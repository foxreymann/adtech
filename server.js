/**
 * Braid Protocol — native HTTP + WebSocket orchestration server.
 */

import 'dotenv/config';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

import { runAuction, listMerchants } from './exchange.js';
import {
  extractIntentSchema,
  negotiateDeal,
  getAgentMetrics,
  resetMetrics,
  recordIntentMatch,
} from './agents.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT) || 3847;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function serveStatic(req, res) {
  let urlPath = req.url?.split('?')[0] || '/';
  if (urlPath === '/') urlPath = '/index.html';

  const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(err.code === 'ENOENT' ? 404 : 500);
      res.end(err.code === 'ENOENT' ? 'Not Found' : 'Server Error');
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

async function handleApi(req, res) {
  const url = new URL(req.url || '/', `http://${req.headers.host}`);

  if (req.method === 'GET' && url.pathname === '/api/health') {
    sendJson(res, 200, {
      ok: true,
      service: 'braid-protocol',
      llm: Boolean(process.env.OPENAI_API_KEY),
    });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/merchants') {
    sendJson(res, 200, { merchants: listMerchants() });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/metrics') {
    sendJson(res, 200, { metrics: getAgentMetrics() });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/reset-metrics') {
    resetMetrics();
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/pipeline') {
    let payload;
    try {
      payload = JSON.parse(await readBody(req));
    } catch {
      sendJson(res, 400, { error: 'Invalid JSON body' });
      return;
    }

    const prompt = payload.prompt?.trim();
    if (!prompt) {
      sendJson(res, 400, { error: 'Missing "prompt" field' });
      return;
    }

    try {
      const intent = await extractIntentSchema(prompt);
      const auction = runAuction(intent);
      if (auction.bids.length) recordIntentMatch();
      const topBid = auction.bids[0];

      let negotiation = null;
      if (topBid) {
        negotiation = await negotiateDeal(intent, topBid);
      }

      const result = {
        intent,
        auction,
        winner: negotiation?.settlement ?? null,
        negotiation: negotiation
          ? {
              agreed: negotiation.agreed,
              finalPrice: negotiation.finalPrice,
              discountPct: negotiation.discountPct,
              transcript: negotiation.transcript,
            }
          : null,
        metrics: getAgentMetrics(auction),
      };

      sendJson(res, 200, result);
    } catch (err) {
      sendJson(res, 500, { error: err.message });
    }
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.url?.startsWith('/api/')) {
    await handleApi(req, res);
    return;
  }

  serveStatic(req, res);
});

const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'connected', message: 'Braid Protocol stream ready' }));

  ws.on('message', async (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      ws.send(JSON.stringify({ type: 'error', error: 'Invalid JSON' }));
      return;
    }

    if (msg.type === 'ping') {
      ws.send(JSON.stringify({ type: 'pong' }));
      return;
    }

    if (msg.type === 'run') {
      const prompt = msg.prompt?.trim();
      if (!prompt) {
        ws.send(JSON.stringify({ type: 'error', error: 'Missing prompt' }));
        return;
      }

      const emit = (event) => {
        if (ws.readyState === ws.OPEN) {
          ws.send(JSON.stringify({ type: 'event', ...event }));
        }
      };

      try {
        ws.send(JSON.stringify({ type: 'run_start', prompt }));

        const intent = await extractIntentSchema(prompt, emit);
        const auction = runAuction(intent);
        emit({ type: 'auction', phase: 'auction', status: 'done', ...auction });

        let winner = null;
        let negotiation = null;

        if (auction.bids.length > 0) {
          recordIntentMatch();
          for (let i = 0; i < Math.min(auction.bids.length, 2); i += 1) {
            const bid = auction.bids[i];
            emit({
              type: 'bid_highlight',
              index: i,
              bid,
              competing: i > 0,
            });
          }

          negotiation = await negotiateDeal(intent, auction.bids[0], emit);
          winner = negotiation.settlement;
        }

        const metrics = getAgentMetrics(auction);

        ws.send(
          JSON.stringify({
            type: 'run_complete',
            intent,
            auction,
            winner,
            negotiation: negotiation
              ? {
                  agreed: negotiation.agreed,
                  finalPrice: negotiation.finalPrice,
                  discountPct: negotiation.discountPct,
                  transcript: negotiation.transcript,
                }
              : null,
            metrics,
          }),
        );
      } catch (err) {
        ws.send(JSON.stringify({ type: 'error', error: err.message }));
      }
      return;
    }

    ws.send(JSON.stringify({ type: 'error', error: 'Unknown message type' }));
  });
});

server.listen(PORT, () => {
  console.log(`\n  Braid Protocol`);
  console.log(`  ─────────────────────────────`);
  console.log(`  Dashboard  http://localhost:${PORT}`);
  console.log(`  WebSocket  ws://localhost:${PORT}/ws`);
  console.log(`  LLM        ${process.env.OPENAI_API_KEY ? 'enabled' : 'heuristic fallback'}`);
  console.log(`\n`);
});
