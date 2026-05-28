/**
 * Thrad Layer — mock RTB engine and merchant catalog.
 */

const CATEGORIES = [
  'hardware',
  'cloud',
  'productivity',
  'devtools',
  'furniture',
  'peripherals',
  'floristry',
];

const GENERIC_KEYWORDS = new Set([
  'delivery',
  'fastest',
  'fast',
  'cheap',
  'best',
  'buy',
  'shop',
  'local',
  'same',
  'day',
]);

/** @typedef {Object} Merchant
 * @property {string} id
 * @property {string} name
 * @property {string[]} categories
 * @property {string[]} regions
 * @property {number} minBudget
 * @property {number} maxBudget
 * @property {number} baseMarginPct
 * @property {number} maxDiscountPct
 * @property {number} floorMarginPct
 * @property {string} inventorySummary
 * @property {Object} product
 * @property {number} basePrice
 * @property {number} shippingDaysMin
 * @property {number} shippingDaysMax
 * @property {string[]} keywords
 */

/** @typedef {Object} IntentSchema
 * @property {string} category
 * @property {number|null} budgetMax
 * @property {string|null} currency
 * @property {string|null} location
 * @property {number|null} deliveryDaysMax
 * @property {string[]} constraints
 * @property {string[]} keywords
 * @property {number} privacyScore
 */

/** @typedef {Object} MerchantBid
 * @property {string} merchantId
 * @property {string} merchantName
 * @property {Object} product
 * @property {number} listPrice
 * @property {number} maxDiscountPct
 * @property {number} floorPrice
 * @property {number} shippingDays
 * @property {string} attributionToken
 * @property {number} matchScore
 */

const MERCHANTS = [
  {
    id: 'm-novaforge',
    name: 'NovaForge Systems',
    categories: ['hardware', 'devtools'],
    regions: ['london', 'uk', 'eu'],
    minBudget: 800,
    maxBudget: 5000,
    baseMarginPct: 18,
    maxDiscountPct: 12,
    floorMarginPct: 8,
    inventorySummary: 'Developer workstations and GPU rigs',
    product: {
      sku: 'NF-DEVPRO-64',
      title: 'DevPro Workstation — Ryzen 9, 64GB RAM, 2TB NVMe',
      specs: ['Ryzen 9 7950X', '64GB DDR5', 'RTX 4070 Ti', '2TB Gen4 SSD'],
    },
    basePrice: 2299,
    shippingDaysMin: 2,
    shippingDaysMax: 4,
    keywords: ['workstation', 'developer', 'fastest', 'delivery', 'gpu'],
  },
  {
    id: 'm-cloudpulse',
    name: 'CloudPulse Credits',
    categories: ['cloud'],
    regions: ['global', 'london', 'uk'],
    minBudget: 50,
    maxBudget: 3000,
    baseMarginPct: 25,
    maxDiscountPct: 20,
    floorMarginPct: 10,
    inventorySummary: 'Prepaid cloud compute and AI API credits',
    product: {
      sku: 'CP-CREDIT-2K',
      title: '£2000 Multi-Cloud Credit Bundle',
      specs: ['AWS + GCP split', '12-month validity', 'Priority support tier'],
    },
    basePrice: 2000,
    shippingDaysMin: 0,
    shippingDaysMax: 0,
    keywords: ['cloud', 'credits', 'api', 'compute'],
  },
  {
    id: 'm-deskflow',
    name: 'DeskFlow Ergonomics',
    categories: ['furniture', 'hardware'],
    regions: ['london', 'uk'],
    minBudget: 200,
    maxBudget: 1800,
    baseMarginPct: 22,
    maxDiscountPct: 15,
    floorMarginPct: 9,
    inventorySummary: 'Standing desks and ergonomic chairs',
    product: {
      sku: 'DF-STAND-PRO',
      title: 'Pro Electric Standing Desk — 160cm',
      specs: ['Dual motor', 'Memory presets', 'Cable tray included'],
    },
    basePrice: 649,
    shippingDaysMin: 3,
    shippingDaysMax: 6,
    keywords: ['desk', 'ergonomic', 'office', 'delivery'],
  },
  {
    id: 'm-syntaxkit',
    name: 'SyntaxKit Pro',
    categories: ['productivity', 'devtools'],
    regions: ['global'],
    minBudget: 0,
    maxBudget: 500,
    baseMarginPct: 40,
    maxDiscountPct: 30,
    floorMarginPct: 15,
    inventorySummary: 'IDE plugins, linters, and team licenses',
    product: {
      sku: 'SK-TEAM-12',
      title: 'SyntaxKit Team License — 12 seats / 1 year',
      specs: ['SSO', 'Shared snippets', 'CI integration'],
    },
    basePrice: 299,
    shippingDaysMin: 0,
    shippingDaysMax: 0,
    keywords: ['productivity', 'ide', 'developer', 'tools'],
  },
  {
    id: 'm-peripheralux',
    name: 'PeripheralUX Labs',
    categories: ['peripherals', 'hardware'],
    regions: ['london', 'uk', 'eu'],
    minBudget: 80,
    maxBudget: 1200,
    baseMarginPct: 20,
    maxDiscountPct: 18,
    floorMarginPct: 7,
    inventorySummary: 'Mechanical keyboards, monitors, docking stations',
    product: {
      sku: 'PU-DOCK-ULTRA',
      title: 'UltraDock Thunderbolt 4 Hub + 34" Curved Monitor Bundle',
      specs: ['TB4 96W', 'UWQHD 165Hz', 'Single-cable desk setup'],
    },
    basePrice: 899,
    shippingDaysMin: 1,
    shippingDaysMax: 3,
    keywords: ['monitor', 'dock', 'peripheral', 'developer'],
  },
  {
    id: 'm-stackhost',
    name: 'StackHost Bare Metal',
    categories: ['cloud', 'hardware'],
    regions: ['london', 'uk'],
    minBudget: 150,
    maxBudget: 2500,
    baseMarginPct: 16,
    maxDiscountPct: 10,
    floorMarginPct: 6,
    inventorySummary: 'Dedicated servers and colocation slots',
    product: {
      sku: 'SH-BM-32',
      title: 'Bare Metal — 32 cores, 128GB, 4×2TB NVMe (London DC)',
      specs: ['32 vCPU', '128GB RAM', '10Gbps port', 'SLA 99.95%'],
    },
    basePrice: 1899,
    shippingDaysMin: 1,
    shippingDaysMax: 2,
    keywords: ['server', 'bare metal', 'london', 'hosting'],
  },
  {
    id: 'm-learnbyte',
    name: 'LearnByte Academy',
    categories: ['productivity'],
    regions: ['global'],
    minBudget: 0,
    maxBudget: 800,
    baseMarginPct: 35,
    maxDiscountPct: 25,
    floorMarginPct: 12,
    inventorySummary: 'Technical courses and certification bundles',
    product: {
      sku: 'LB-FULLSTACK',
      title: 'Full-Stack Engineering Bootcamp — Lifetime access',
      specs: ['120h video', 'Mentor sessions', 'Certificate'],
    },
    basePrice: 499,
    shippingDaysMin: 0,
    shippingDaysMax: 0,
    keywords: ['course', 'learning', 'developer', 'training'],
  },
  {
    id: 'm-greenbyte',
    name: 'GreenByte Refurb',
    categories: ['hardware'],
    regions: ['london', 'uk'],
    minBudget: 400,
    maxBudget: 2200,
    baseMarginPct: 14,
    maxDiscountPct: 8,
    floorMarginPct: 5,
    inventorySummary: 'Certified refurbished laptops and workstations',
    product: {
      sku: 'GB-REFURB-MBP',
      title: 'Refurb M3 Pro MacBook — 36GB / 1TB (Grade A)',
      specs: ['M3 Pro', '36GB unified', '1TB SSD', '2-year warranty'],
    },
    basePrice: 1799,
    shippingDaysMin: 2,
    shippingDaysMax: 5,
    keywords: ['laptop', 'refurb', 'budget', 'workstation'],
  },
  {
    id: 'm-katowice-blooms',
    name: 'Katowice Blooms',
    currency: 'PLN',
    categories: ['floristry'],
    regions: ['katowice', 'silesia', 'poland', 'pl'],
    minBudget: 40,
    maxBudget: 800,
    baseMarginPct: 35,
    maxDiscountPct: 18,
    floorMarginPct: 12,
    inventorySummary: 'Same-day bouquets and event florals in Katowice',
    product: {
      sku: 'KB-BOUQUET-CLASSIC',
      title: 'Classic Rose & Seasonal Bouquet — same-day Katowice',
      specs: ['24 stems', 'Local delivery 3h', 'Gift card included'],
    },
    basePrice: 149,
    shippingDaysMin: 0,
    shippingDaysMax: 1,
    keywords: ['flowers', 'bouquet', 'roses', 'florist', 'katowice', 'delivery', 'gift'],
  },
  {
    id: 'm-slaski-bukiet',
    name: 'Śląski Bukiet',
    currency: 'PLN',
    categories: ['floristry'],
    regions: ['katowice', 'chorzow', 'sosnowiec', 'silesia', 'poland'],
    minBudget: 30,
    maxBudget: 600,
    baseMarginPct: 32,
    maxDiscountPct: 22,
    floorMarginPct: 10,
    inventorySummary: 'Affordable daily flowers across Upper Silesia',
    product: {
      sku: 'SB-DAILY-MIX',
      title: 'Daily Mixed Seasonal Flowers — Katowice metro',
      specs: ['Hand-tied', 'Eco wrap', '2h express option'],
    },
    basePrice: 89,
    shippingDaysMin: 0,
    shippingDaysMax: 1,
    keywords: ['flowers', 'florist', 'bouquet', 'katowice', 'cheap', 'local'],
  },
  {
    id: 'm-euroflor-pl',
    name: 'EuroFlor Poland',
    currency: 'PLN',
    categories: ['floristry'],
    regions: ['poland', 'katowice', 'krakow', 'warsaw', 'eu'],
    minBudget: 60,
    maxBudget: 1200,
    baseMarginPct: 28,
    maxDiscountPct: 15,
    floorMarginPct: 11,
    inventorySummary: 'Premium weddings, funerals, and corporate floral',
    product: {
      sku: 'EF-PREMIUM-BOX',
      title: 'Premium Florist Box — orchids & hydrangeas',
      specs: ['Luxury packaging', 'Named occasion card', 'Nationwide cold-chain'],
    },
    basePrice: 279,
    shippingDaysMin: 1,
    shippingDaysMax: 2,
    keywords: ['flowers', 'wedding', 'premium', 'bouquet', 'poland', 'delivery'],
  },
];

function token(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function floorPrice(merchant) {
  const margin = merchant.floorMarginPct / 100;
  return Math.round(merchant.basePrice * (1 - merchant.baseMarginPct / 100 + margin));
}

function keywordOverlap(a, b) {
  const setB = new Set(b.map((k) => k.toLowerCase()));
  let hits = 0;
  for (const word of a) {
    if (setB.has(word.toLowerCase())) hits += 1;
  }
  return hits;
}

function scoreMerchant(merchant, intent) {
  let score = 0;
  const intentCategory = intent.category?.toLowerCase();

  const knownCategory = intentCategory && CATEGORIES.includes(intentCategory);
  if (knownCategory && merchant.categories.includes(intentCategory)) {
    score += 45;
  } else if (knownCategory) {
    score -= 50;
  }

  const intentKw = (intent.keywords || []).filter((k) => !GENERIC_KEYWORDS.has(k.toLowerCase()));
  const overlap = keywordOverlap(intentKw.length ? intentKw : intent.keywords || [], merchant.keywords);
  score += Math.min(overlap * 10, 35);

  if (intent.budgetMax != null) {
    if (intent.budgetMax >= merchant.minBudget && intent.budgetMax <= merchant.maxBudget) {
      score += 20;
    } else if (intent.budgetMax >= merchant.basePrice * 0.85) {
      score += 10;
    } else if (intent.budgetMax < merchant.basePrice) {
      score -= 15;
    }
  }

  if (intent.location) {
    const loc = intent.location.toLowerCase();
    if (merchant.regions.some((r) => loc.includes(r) || r.includes(loc))) {
      score += 12;
    }
  }

  if (intent.deliveryDaysMax != null) {
    if (merchant.shippingDaysMax <= intent.deliveryDaysMax) {
      score += 15;
    } else {
      score -= 8;
    }
  }

  for (const c of intent.constraints || []) {
    const lower = c.toLowerCase();
    if (merchant.keywords.some((k) => lower.includes(k))) score += 4;
    if (merchant.inventorySummary.toLowerCase().includes(lower.slice(0, 12))) score += 3;
  }

  return Math.max(0, Math.min(100, score));
}

/**
 * Run mock RTB auction against intent schema.
 * @param {IntentSchema} intent
 * @param {{ topN?: number }} [opts]
 * @returns {{ bids: MerchantBid[], auctionId: string, timestamp: string }}
 */
export function runAuction(intent, opts = {}) {
  const topN = opts.topN ?? 4;
  const auctionId = token('auction');

  const ranked = MERCHANTS.map((merchant) => ({
    merchant,
    matchScore: scoreMerchant(merchant, intent),
  }))
    .filter(({ matchScore }) => matchScore > 15)
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, topN);

  const bids = ranked.map(({ merchant, matchScore }) => {
    const shipDays =
      intent.deliveryDaysMax != null
        ? Math.min(merchant.shippingDaysMax, intent.deliveryDaysMax)
        : merchant.shippingDaysMin;

    return {
      merchantId: merchant.id,
      merchantName: merchant.name,
      currency: merchant.currency || intent.currency || 'GBP',
      product: { ...merchant.product, inventorySummary: merchant.inventorySummary },
      listPrice: merchant.basePrice,
      maxDiscountPct: merchant.maxDiscountPct,
      floorPrice: floorPrice(merchant),
      shippingDays: shipDays,
      attributionToken: token('attr'),
      matchScore,
      marginProfile: {
        baseMarginPct: merchant.baseMarginPct,
        floorMarginPct: merchant.floorMarginPct,
      },
    };
  });

  return {
    auctionId,
    timestamp: new Date().toISOString(),
    bids,
    meta: { merchantsConsidered: MERCHANTS.length, qualified: bids.length },
  };
}

export function getMerchantById(id) {
  return MERCHANTS.find((m) => m.id === id) ?? null;
}

export function listMerchants() {
  return MERCHANTS.map(({ id, name, categories, basePrice, inventorySummary }) => ({
    id,
    name,
    categories,
    basePrice,
    inventorySummary,
  }));
}

export { MERCHANTS, CATEGORIES };
