  Architecture map

  ┌───────────────────┬────────────────────────────────────────────────────────────────────────────────┐
  │ File              │ Responsibility                                                                 │
  ├───────────────────┼────────────────────────────────────────────────────────────────────────────────┤
  │ package.json      │ ESM project; deps: ws, dotenv only                                             │
  │ server.js         │ Native http static server + /ws WebSocket stream + REST /api/*                 │
  │ exchange.js       │ Thrad mock RTB — 8 merchants, intent scoring, auction bids                     │
  │ agents.js         │ LLM/heuristic intent extraction, 3-turn negotiation, PoC signing, CPIM/ACR/NMY │
  │ public/index.html │ Tailwind dashboard — lifecycle chips, bids, terminal, receipt                  │
  │ .env.example      │ OPENAI_API_KEY, OPENAI_MODEL, PORT                                             │
  └───────────────────┴────────────────────────────────────────────────────────────────────────────────┘

  Pipeline flow

  mermaid flowchart

  flowchart LR
    A[User prompt] --> B[Context proxy]
    B --> C[Intent schema]
    C --> D[RTB auction]
    D --> E[Top merchant bid]
    E --> F[3-turn negotiation]
    F --> G[Proof of Conversion]
    G --> H[Metrics + receipt]

  What’s in place

  • package.json — npm start / npm run dev (--watch)
  • server.js — serves /public, WebSocket { type: "run", prompt }, REST POST /api/pipeline
  • exchange.js — 8 merchants with margins, floors, keywords, match scoring
  • agents.js — OpenAI JSON intent (with heuristic fallback), negotiation, HMAC attribution token
  • public/index.html — live UI wired to WebSocket events

  Run it

  cd /home/user/code/foxreymann/adtech
  cp .env.example .env   # optional: add OPENAI_API_KEY
  npm install
  npm start

  Open http://localhost:3847, click Run pipeline, or:

  curl -s -X POST http://localhost:3847/api/pipeline \
    -H 'Content-Type: application/json' \
    -d '{"prompt":"Find the fastest delivery option for a developer workstation under £2500 in London"}'

  Without an API key, the heuristic parser still produces a full run (verified: NovaForge settles at £2069 with Thrad PoC + metrics).

  The server is running in the background on port 3847. Say if you want a README, stricter LLM prompts, or multi-merchant parallel negotiations.


### Project Description

Braid Protocol is an autonomous, privacy-preserving micro-negotiation and ad insertion framework built entirely in vanilla JavaScript with minimal dependencies, enabling AI shopping agents to safely expose anonymized commercial intent to an ad exchange, haggle transaction terms with automated merchant bots, and natively settle purchases with secure ad attribution.

### Environment & Constraint Rules
- Language & Runtime: Pure Vanilla JavaScript / Modern Node.js (ES Modules, `"type": "module"`). No TypeScript, no compilation steps.
- Dependencies: Keep npm installs to the absolute minimum. Use only `ws` (for WebSockets) and `dotenv` (for managing your LLM/OpenAI API key). Use the built-in Node.js `http` module for the server—no Express, no Fastify.
- Frontend: A single, lightweight `index.html` file using native Vanilla JS DOM manipulation and a CSS framework via CDN (Tailwind CSS CDN link) for an elegant UI. No React, no Next.js, no bundlers (Vite/Webpack). 

### System Components to Implement

1. **The User Agent Context Proxy (Privacy Layer)**
   - Create a module that accepts a user's natural language request (e.g., "Find the fastest delivery option for a developer workstation under £2500 in London").
   - Extract a tokenized, privacy-safe "Intent Schema" using a lightweight fetch call to an LLM API, stripping personal data but preserving commercial constraints (budget, delivery SLAs, location radius).

2. **The Autonomous Ad Exchange Router (The Thrad Layer)**
   - Build a local mock Real-Time Bidding (RTB) engine in native JS. It maps incoming Intent Schemas against an in-memory array of simulated Merchants (e.g., hardware suppliers, cloud credits, productivity tools).
   - The exchange returns "Prompt-Aware Ads"—structured JSON payloads containing Merchant ID, product specifications, maximum discount parameters, and an Ad Attribution Token.

3. **Multi-Agent Micro-Negotiation Engine**
   - Implement an asynchronous state machine where the User's Agent and the Merchant's Bidding Agent negotiate transaction terms.
   - The User Agent tries to maximize user value (lowest price, fastest shipping); the Merchant Agent attempts to close the sale within its pre-programmed margin thresholds. 
   - Limit the negotiation loop to a lightning-fast 3-turn exchange using structured JSON data.

4. **AI-Native Attribution & Settlement Simulation**
   - Upon a finalized deal, sign a "Proof of Conversion" token simulating a successful purchase event reported back to Thrad's platform.
   - Track and compute agent-centric ad metrics: Cost Per Intent Match (CPIM), Agent Conversion Rate (ACR), and Negotiated Margin Yield.

### Step-by-Step Execution Plan

Execute the following steps, writing fully realized, robust, non-placeholder JavaScript code. If you initialize a file, complete its whole implementation.

**Step 1: Project Initialization & Directory Scaffolding**
- Scaffold a clean, flat workspace containing:
  - `server.js` (The native Node.js HTTP + WebSocket server)
  - `agents.js` (The agent logic and negotiation engine)
  - `exchange.js` (The ad exchange router and mock database)
  - `/public/index.html` (The frontend UI)
- Generate a single `package.json` with only `ws` and `dotenv` in the dependencies.

**Step 2: Core Data Schemas & Mocking Systems**
- Write pure JavaScript data structures and factories in `exchange.js`.
- Seed a dynamic dataset of 5-10 distinct merchants featuring distinct target profiles, inventory margins, and agent-negotiation limits.

**Step 3: End-to-End Agentic Commerce API & WebSockets**
- Code the native `server.js` handling the full pipeline:
  1. Serve static files from `/public`.
  2. Handle incoming WebSocket connections to stream the live negotiation steps to the browser client interface.
  3. Orchestrate the pipeline: User Prompt -> Context Extraction -> Ad Bidding -> Agent Haggling -> Attribution Payload generation.

**Step 4: The Vanilla JS "God Mode" Visualizer Dashboard**
- Design an immersive, beautiful dashboard inside `public/index.html` using Tailwind via CDN.
- Use native `fetch` and `WebSocket` APIs to communicate with the server.
- Visually chart the backend lifecycle dynamically using `document.createElement`: display the sanitized intent schema, side-by-side competing Merchant bids, a real-time terminal window showing the two AI agents arguing over pricing, and a sleek "Receipt" display featuring a Thrad conversion badge.

### Instructions
Analyze this setup, map out the required file boundaries, and begin assembling the ultra-lean file system structure and foundational JavaScript files. Ensure the code is highly scannable, clean, and incredibly fast to boot up. Start by generating the `package.json` and the `server.js` infrastructure.
