/**
 * User Agent Context Proxy, negotiation engine, attribution & metrics.
 */

import { createHash, createHmac } from 'node:crypto';
import { getMerchantById } from './exchange.js';

const MAX_TURNS = 3;
const ATTRIBUTION_SECRET = process.env.ATTRIBUTION_SECRET || 'braid-local-dev-secret';

/** @typedef {import('./exchange.js').IntentSchema} IntentSchema */

let metricsState = {
  intentMatches: 0,
  conversions: 0,
  totalSpend: 0,
  totalMarginYield: 0,
};

/**
 * Extract privacy-safe intent via OpenAI; falls back to heuristic parser.
 * @param {string} userPrompt
 * @param {(event: object) => void} [emit]
 */
export async function extractIntentSchema(userPrompt, emit) {
  emit?.({ phase: 'intent', status: 'start', message: 'Sanitizing user prompt…' });

  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey) {
    try {
      const schema = await extractViaLlm(userPrompt, apiKey);
      emit?.({ phase: 'intent', status: 'done', schema });
      return schema;
    } catch (err) {
      emit?.({
        phase: 'intent',
        status: 'fallback',
        message: `LLM unavailable (${err.message}); using local parser.`,
      });
    }
  } else {
    emit?.({
      phase: 'intent',
      status: 'fallback',
      message: 'No OPENAI_API_KEY — using local heuristic parser.',
    });
  }

  const schema = extractHeuristic(userPrompt);
  emit?.({ phase: 'intent', status: 'done', schema });
  return schema;
}

async function extractViaLlm(userPrompt, apiKey) {
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `You are a privacy layer. Convert shopping requests into a tokenized Intent Schema JSON.
Strip all PII (names, emails, phone, exact addresses). Keep only commercial constraints.
Pick category from the user's actual product need (e.g. flowers → floristry, laptops → hardware). Do NOT default to hardware for non-tech requests.
Return JSON: {"category":"hardware|cloud|productivity|devtools|furniture|peripherals|floristry","budgetMax":number|null,"currency":"GBP"|"USD"|"PLN"|"EUR"|null,"location":"city or region only, no street","deliveryDaysMax":number|null,"constraints":["..."],"keywords":["..."],"privacyScore":0-100}`,
        },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`OpenAI ${res.status}: ${body.slice(0, 120)}`);
  }

  const data = await res.json();
  const raw = data.choices?.[0]?.message?.content;
  const parsed = JSON.parse(raw);
  return normalizeIntent(parsed);
}

const CATEGORY_ALIASES = {
  flowers: 'floristry',
  flower: 'floristry',
  florist: 'floristry',
  bouquet: 'floristry',
  floristry: 'floristry',
  laptop: 'hardware',
  workstation: 'hardware',
  computer: 'hardware',
};

const CITY_PATTERNS = [
  ['katowice', 'katowice'],
  ['krakow', 'krakow'],
  ['kraków', 'krakow'],
  ['warsaw', 'warsaw'],
  ['warszawa', 'warsaw'],
  ['london', 'london'],
  ['chorzow', 'chorzow'],
  ['sosnowiec', 'sosnowiec'],
];

function extractHeuristic(userPrompt) {
  const text = userPrompt.toLowerCase();
  const budgetGbp = text.match(/(?:£|gbp\s*)(\d[\d,]*)/i);
  const budgetPln = text.match(/(\d[\d,]*)\s*(?:zł|zl|pln)/i) || text.match(/(?:pln|zł)\s*(\d[\d,]*)/i);
  const budgetGeneric = text.match(/under\s+(\d[\d,]*)/i);
  const budgetMatch = budgetPln || budgetGbp || budgetGeneric;
  const budgetMax = budgetMatch ? Number(budgetMatch[1].replace(/,/g, '')) : null;

  let category = null;
  if (/flower|bouquet|florist|roses|wedding\s+floral|bukiet|kwiat/.test(text)) category = 'floristry';
  else if (/cloud|hosting|server|api/.test(text)) category = 'cloud';
  else if (/desk|chair|furniture/.test(text)) category = 'furniture';
  else if (/course|learn|training/.test(text)) category = 'productivity';
  else if (/keyboard|monitor|dock|peripheral/.test(text)) category = 'peripherals';
  else if (/plugin|ide|linter|devtools/.test(text)) category = 'devtools';
  else if (/workstation|laptop|computer|gpu|developer|macbook|pc\b/.test(text)) category = 'hardware';

  let location = null;
  for (const [needle, city] of CITY_PATTERNS) {
    if (text.includes(needle)) {
      location = city;
      break;
    }
  }
  if (!location && /\bpoland\b|\bpolska\b/.test(text)) location = 'poland';
  if (!location && /uk|britain/.test(text)) location = 'uk';

  let deliveryDaysMax = null;
  if (/flower|bouquet|florist|kwiat/.test(text)) deliveryDaysMax = 1;
  if (/fastest|asap|same.?day|urgent|today/.test(text)) deliveryDaysMax = 1;
  else if (/next.?day/.test(text)) deliveryDaysMax = 1;
  else if (/week/.test(text)) deliveryDaysMax = 7;

  const keywords = [];
  const terms = [
    'flowers',
    'bouquet',
    'florist',
    'katowice',
    'workstation',
    'developer',
    'delivery',
    'gpu',
    'laptop',
    'cloud',
    'roses',
    'gift',
  ];
  for (const t of terms) {
    if (text.includes(t)) keywords.push(t);
  }
  if (!keywords.length) {
    keywords.push(...text.split(/\s+/).filter((w) => w.length > 3).slice(0, 8));
  }

  let currency = null;
  if (budgetPln || /zł|pln/.test(text)) currency = 'PLN';
  else if (budgetGbp || text.includes('£')) currency = 'GBP';

  const constraints = [];
  if (budgetMax) constraints.push(`budget_cap_${budgetMax}`);
  if (deliveryDaysMax) constraints.push(`sla_${deliveryDaysMax}d`);
  if (location) constraints.push(`region_${location}`);

  return normalizeIntent({
    category,
    budgetMax,
    currency,
    location,
    deliveryDaysMax,
    constraints,
    keywords,
    privacyScore: 88,
  });
}

function normalizeIntent(raw) {
  let category = raw.category?.toLowerCase() ?? null;
  if (category && CATEGORY_ALIASES[category]) category = CATEGORY_ALIASES[category];
  const kw = (raw.keywords || []).map((k) => k.toLowerCase());
  if (!category || category === 'hardware') {
    if (kw.some((k) => ['flowers', 'flower', 'bouquet', 'florist', 'roses', 'bukiet', 'kwiaty'].includes(k))) {
      category = 'floristry';
    }
  }
  if (!category) category = null;

  return {
    category,
    budgetMax: raw.budgetMax ?? null,
    currency: raw.currency ?? null,
    location: raw.location ?? null,
    deliveryDaysMax: raw.deliveryDaysMax ?? null,
    constraints: Array.isArray(raw.constraints) ? raw.constraints : [],
    keywords: Array.isArray(raw.keywords) ? raw.keywords : [],
    privacyScore: typeof raw.privacyScore === 'number' ? raw.privacyScore : 85,
  };
}

/**
 * 3-turn micro-negotiation between user agent and merchant agent.
 * @param {IntentSchema} intent
 * @param {import('./exchange.js').MerchantBid} bid
 * @param {(event: object) => void} [emit]
 */
export async function negotiateDeal(intent, bid, emit) {
  const merchant = getMerchantById(bid.merchantId);
  if (!merchant) throw new Error(`Unknown merchant: ${bid.merchantId}`);

  const transcript = [];
  let currentPrice = bid.listPrice;
  let currentShipping = bid.shippingDays;
  let agreed = false;

  const userTarget =
    intent.budgetMax != null
      ? Math.min(intent.budgetMax, Math.round(bid.listPrice * 0.88))
      : Math.round(bid.listPrice * 0.9);

  const merchantFloor = bid.floorPrice;

  emit?.({
    phase: 'negotiation',
    status: 'start',
    merchantId: bid.merchantId,
    merchantName: bid.merchantName,
  });

  for (let turn = 1; turn <= MAX_TURNS; turn += 1) {
    const userOffer = computeUserOffer(turn, userTarget, currentPrice, intent);
    const userMessage = buildUserMessage(turn, userOffer, currentShipping, intent);

    transcript.push({
      turn,
      agent: 'user',
      role: 'buyer',
      offer: userOffer,
      message: userMessage,
    });
    emit?.({ phase: 'negotiation', turn, agent: 'user', ...transcript.at(-1) });

    await delay(120);

    const merchantResponse = computeMerchantResponse(
      turn,
      merchant,
      userOffer,
      currentPrice,
      merchantFloor,
      bid.maxDiscountPct,
      intent,
    );

    currentPrice = merchantResponse.price;
    currentShipping = merchantResponse.shippingDays;

    transcript.push({
      turn,
      agent: 'merchant',
      role: 'seller',
      offer: { price: currentPrice, shippingDays: currentShipping },
      message: merchantResponse.message,
      accepted: merchantResponse.accepted,
    });
    emit?.({ phase: 'negotiation', turn, agent: 'merchant', ...transcript.at(-1) });

    if (merchantResponse.accepted) {
      agreed = true;
      break;
    }

    await delay(120);
  }

  const budgetOk = intent.budgetMax == null || currentPrice <= intent.budgetMax;
  if (!agreed && budgetOk && currentPrice <= userTarget * 1.05) {
    agreed = true;
    transcript.push({
      turn: MAX_TURNS,
      agent: 'merchant',
      role: 'seller',
      message: 'Final concession — deal closed at current terms.',
      accepted: true,
    });
  }

  const finalPrice = currentPrice;
  const discountPct = ((bid.listPrice - finalPrice) / bid.listPrice) * 100;
  const marginYield = computeMarginYield(merchant, finalPrice);

  const settlement = agreed
    ? buildSettlement(intent, bid, { finalPrice, currentShipping, discountPct, marginYield, transcript })
    : null;

  if (settlement) {
    metricsState.conversions += 1;
    metricsState.totalSpend += finalPrice;
    metricsState.totalMarginYield += marginYield;
  }

  emit?.({
    phase: 'negotiation',
    status: 'done',
    agreed,
    finalPrice,
    discountPct: Math.round(discountPct * 100) / 100,
    marginYield,
    transcript,
    settlement,
  });

  return { agreed, finalPrice, discountPct, marginYield, transcript, settlement };
}

function computeUserOffer(turn, target, currentPrice, intent) {
  const aggression = turn === 1 ? 0.92 : turn === 2 ? 0.88 : 0.85;
  let price = Math.round(Math.min(target, currentPrice * aggression));
  if (intent.deliveryDaysMax != null && turn >= 2) {
    price = Math.round(price * 0.99);
  }
  return {
    price,
    shippingDays: intent.deliveryDaysMax ?? null,
    bundle: turn === 3 ? 'request_warranty_extension' : null,
  };
}

function moneySymbol(intent) {
  if (intent.currency === 'PLN') return 'zł';
  if (intent.currency === 'EUR') return '€';
  if (intent.currency === 'USD') return '$';
  return '£';
}

function buildUserMessage(turn, offer, shipping, intent) {
  const sym = moneySymbol(intent);
  const sla = intent.deliveryDaysMax ? `${intent.deliveryDaysMax}-day delivery` : 'standard shipping';
  const lines = [
    `Turn ${turn}: We value speed and price — targeting ${sym}${offer.price}.`,
    `Require ${sla}; current quote shipping ~${shipping ?? '—'} days.`,
  ];
  if (turn === 3) lines.push('Final offer — include warranty extension or we walk.');
  return lines.join(' ');
}

function computeMerchantResponse(turn, merchant, userOffer, currentPrice, floor, maxDiscountPct, intent) {
  const sym = moneySymbol(intent);
  const maxDrop = merchant.basePrice * (maxDiscountPct / 100);
  const minAllowed = Math.max(floor, merchant.basePrice - maxDrop);

  let nextPrice = currentPrice;
  let accepted = false;
  let message = '';

  if (userOffer.price >= minAllowed) {
    nextPrice = userOffer.price;
    accepted = true;
    message = `Accepted ${sym}${nextPrice} — margin within policy. Attribution locked.`;
  } else if (userOffer.price >= minAllowed * 0.97) {
    nextPrice = Math.round(minAllowed);
    accepted = turn >= 2;
    message = accepted
      ? `Met you at floor ${sym}${nextPrice} — closing now.`
      : `Counter ${sym}${nextPrice} — floor adjacent.`;
  } else {
    const concession = (currentPrice - minAllowed) * (turn === 1 ? 0.4 : turn === 2 ? 0.65 : 0.9);
    nextPrice = Math.round(Math.max(minAllowed, currentPrice - concession));
    message = `Cannot meet ${sym}${userOffer.price}; counter ${sym}${nextPrice} (floor ${sym}${minAllowed}).`;
    if (turn === MAX_TURNS) {
      nextPrice = Math.round(minAllowed);
      accepted = true;
      message = `Final offer ${sym}${nextPrice} at policy floor — deal closed.`;
    }
  }

  const shippingDays =
    userOffer.shippingDays != null
      ? Math.max(merchant.shippingDaysMin, Math.min(merchant.shippingDaysMax, userOffer.shippingDays))
      : merchant.shippingDaysMin;

  return { price: nextPrice, shippingDays, message, accepted };
}

function computeMarginYield(merchant, finalPrice) {
  const cost = merchant.basePrice * (1 - merchant.baseMarginPct / 100);
  if (finalPrice <= 0) return 0;
  return Math.round(((finalPrice - cost) / finalPrice) * 10000) / 100;
}

function buildSettlement(intent, bid, details) {
  const proof = signProofOfConversion({
    merchantId: bid.merchantId,
    attributionToken: bid.attributionToken,
    finalPrice: details.finalPrice,
    productSku: bid.product.sku,
    timestamp: new Date().toISOString(),
  });

  return {
    merchantId: bid.merchantId,
    merchantName: bid.merchantName,
    currency: bid.currency,
    product: bid.product,
    finalPrice: details.finalPrice,
    listPrice: bid.listPrice,
    discountPct: details.discountPct,
    shippingDays: details.currentShipping,
    marginYield: details.marginYield,
    attributionToken: bid.attributionToken,
    proofOfConversion: proof,
    transcript: details.transcript,
    intentSnapshot: intent,
  };
}

function signProofOfConversion(payload) {
  const body = JSON.stringify(payload);
  const digest = createHash('sha256').update(body).digest('hex');
  const sig = createHmac('sha256', ATTRIBUTION_SECRET).update(digest).digest('hex');
  return {
    version: 'braid-poc-v1',
    digest,
    signature: sig,
    payload,
    thradReportUrl: `https://thrad.io/report/${payload.attributionToken}`,
  };
}

/**
 * Run full pipeline: pick top bid and negotiate (optionally all top bids sequentially — we take winner).
 */
export async function runPipeline(userPrompt, auctionResult, emit) {
  const intent = await extractIntentSchema(userPrompt, emit);

  emit?.({ phase: 'auction', status: 'start' });
  emit?.({ phase: 'auction', status: 'done', ...auctionResult });

  if (!auctionResult.bids?.length) {
    return {
      intent,
      auction: auctionResult,
      winner: null,
      metrics: getAgentMetrics(),
    };
  }

  const topBid = auctionResult.bids[0];
  if (auctionResult.bids?.length) recordIntentMatch();

  const negotiation = await negotiateDeal(intent, topBid, emit);

  return {
    intent,
    auction: auctionResult,
    winner: negotiation.settlement,
    negotiation,
    metrics: getAgentMetrics(auctionResult),
  };
}

export function getAgentMetrics(auctionResult) {
  const bidCount = auctionResult?.bids?.length ?? 0;
  const cpim =
    metricsState.intentMatches > 0
      ? Math.round((metricsState.totalSpend / metricsState.intentMatches) * 100) / 100
      : 0;

  const acr =
    metricsState.intentMatches > 0
      ? Math.round((metricsState.conversions / metricsState.intentMatches) * 10000) / 100
      : 0;

  const negotiatedMarginYield =
    metricsState.conversions > 0
      ? Math.round((metricsState.totalMarginYield / metricsState.conversions) * 100) / 100
      : 0;

  return {
    CPIM: cpim,
    ACR: acr,
    NegotiatedMarginYield: negotiatedMarginYield,
    session: {
      qualifiedBids: bidCount,
      conversions: metricsState.conversions,
      intentMatches: metricsState.intentMatches,
    },
  };
}

export function recordIntentMatch() {
  metricsState.intentMatches += 1;
}

export function resetMetrics() {
  metricsState = {
    intentMatches: 0,
    conversions: 0,
    totalSpend: 0,
    totalMarginYield: 0,
  };
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
