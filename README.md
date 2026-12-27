# Twiggy Genie

Twiggy Genie is an AI-first conversational food-ordering application. Users
discover restaurants, explore menus, manage carts and complete checkout through
natural-language conversations with a Gemini-powered concierge.

The frontend does not duplicate food-ordering business logic. It communicates
with the existing Express Commerce API and Gemini agent, while the agent executes
the existing MCP tools.

## Architecture

```text
User
  -> Next.js Web Application
  -> Gemini AI Agent
  -> MCP Server (Streamable HTTP)
  -> Express Commerce API
  -> Prisma
  -> Neon PostgreSQL
```

Request flow:

1. The frontend sends an authenticated chat request to `/api/agent/stream`.
2. The Next.js route streams events from the Gemini agent package.
3. Gemini chooses one of the eight MCP tools.
4. The agent connects to `/mcp` using the user's bearer token.
5. MCP forwards the operation to the Commerce API.
6. The Commerce API applies authentication, dietary, allergen, budget and
   order-confirmation rules.
7. Prisma persists user, cart and order state in PostgreSQL.

The frontend receives streamed text and tool-status events. It only displays
success after the corresponding MCP result confirms success.

## Technology stack

- Monorepo: pnpm workspace
- Frontend: Next.js 16, React 19, TypeScript
- AI: official `@google/genai` TypeScript SDK
- MCP: official `@modelcontextprotocol/sdk`
- API: Express, Zod, TypeScript
- Database: Neon PostgreSQL, Prisma
- Authentication: bearer tokens hashed in the database
- Evaluation: custom TypeScript framework with JSON and Markdown reports

## Project structure

```text
apps/api              Express Commerce API
apps/mcp-server       Streamable HTTP MCP server
apps/web              Next.js AI-first frontend
packages/agent        Gemini orchestration and MCP client
packages/database     Prisma schema, migrations and seed
packages/evaluation   Deterministic/live evaluation framework
dataset               Imported restaurant and dish data
```

## Prerequisites

- Node.js 22 or newer
- pnpm 10
- Neon PostgreSQL credentials
- A valid Gemini API key for live agent tests

The repository already contains local environment files for the current
development setup. Do not commit real keys or tokens.

## Installation

```powershell
pnpm install
```

## Environment configuration

The agent reads `packages/agent/.env`:

```env
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
MCP_SERVER_URL=http://localhost:4001/mcp
```

The frontend uses public URLs only:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_AGENT_URL=/api/agent/stream
```

```env
COMMERCE_API_URL=http://localhost:4000
EVAL_API_KEY= # Optional in dev; required (or endpoint returns 403) in production
```

Database configuration remains in `packages/database/.env`.

## Database setup

```powershell
pnpm --filter database exec prisma generate
pnpm --filter database exec prisma migrate deploy
pnpm --filter database exec prisma validate
```

The dataset is already imported in the current database. Do not modify records
to make safety tests pass.

## Start services

Build first if running production servers:

```powershell
pnpm build
```

Start in this order:

```powershell
pnpm --filter api start      # or: pnpm --filter api dev
pnpm --filter mcp-server start # or: pnpm --filter mcp-server dev
pnpm --filter web start      # or: pnpm --filter web dev
```

The services use:

- Commerce API: `http://localhost:4000`
- MCP server: `http://localhost:4001/mcp`
- Frontend: `http://localhost:3000`

Use `pnpm --filter web start` and `pnpm --filter api start` after `pnpm build`.

## Main capabilities

- Registration, login and logout
- Saved diet, allergen, city, budget and address preferences
- Natural-language restaurant discovery
- Menu exploration
- Cart add/update/remove operations
- Backend order preview
- Explicit normal, over-budget and high-value confirmation
- Order placement, tracking and eligible cancellation
- Streaming Gemini responses
- Visible MCP tool execution states
- Backend-verified dietary and allergen safety
- Conversation and user isolation

## Verification commands

```powershell
pnpm build
pnpm --filter api test
pnpm --filter api test:expiry
pnpm --filter agent test
pnpm --filter web test
pnpm --filter evaluation test
pnpm --filter web lint
pnpm --filter database exec prisma validate
pnpm --filter database exec prisma migrate status
pnpm --filter evaluation eval:full
pnpm --filter api test:safety
```

Run `pnpm --filter api test:safety` after `eval:full` so it intentionally exercises the isolated `30 requests / 15 min` `/api/eval` rate limiter without consuming evaluation token quota.

Individual evaluation suites:

```powershell
pnpm --filter evaluation eval:unit
pnpm --filter evaluation eval:agent
pnpm --filter evaluation eval:mcp
pnpm --filter evaluation eval:safety
pnpm --filter evaluation eval:e2e
pnpm --filter evaluation eval:performance
```

The evaluation framework writes:

- `packages/evaluation/reports/evaluation-report.json`
- `packages/evaluation/reports/evaluation-report.md`

## M7 verification results

The latest M7 regression run (`2026-12-27T06:45:52.736Z`) completed:

- Full evaluation: **56/56 passed** (52 unique deterministic scenarios + 4 live suites; duplicate execution removed from `cli.ts`)
- Failed: **0**
- Skipped: **0**
- Pass percentage: **100%**
- Agent metrics: Correct tool selection **100.00%**, Tool argument validity **92.00%** (reflects 2 intentional negative mock scenarios: invalid tool arguments and missing order confirmation), Task completion **100.00%**, Unnecessary tool invocation **0.00%**, Agent error rate **0.00%**
- Monorepo build (`pnpm build`, including `packages/database`): passed
- Production API startup (`pnpm --filter api start` → `node dist/server.js`): passed (`/health` reports `database: "connected"`)
- Unit tests: `api` **10/10** (includes `normalizeCity()` and `/api/eval/token` security), `agent` **16/17** (includes HTTP 429 error reporting; 1 env-gated skip), `web` **2/2**, `evaluation` **5/5**
- Order confirmation expiry runtime test (`pnpm --filter api test:expiry`): passed (6/6 assertions against real PostgreSQL)
- Live API safety script (`pnpm --filter api test:safety`): passed (isolated `evalLimiter` returns `429` without blocking `/api/auth/signup` or `/api/auth/login`)
- Frontend ESLint (`pnpm --filter web lint`): passed
- Prisma schema validation & migration status: passed (4 migrations, up to date)

Latest measured performance (from `packages/evaluation/reports/evaluation-report.md`):

- Agent response: **3347.07 ms** (1 sample, P50/P95 3347.07 ms, 100.00% success)
- First streamed event: **961.35 ms** (1 sample, P50/P95 961.35 ms, 100.00% success)
- MCP tool: **447.12 ms** average (3 samples, P50 420.07 ms, P95 510.10 ms, 100.00% success)
- Commerce API: **391.06 ms** average (3 samples, P50 370.95 ms, P95 435.52 ms, 100.00% success)
- End-to-end: **4988.22 ms** (1 sample, P50/P95 4988.22 ms, 100.00% success)

### MCP rate-limit investigation & efficiency

- The MCP server enforces an in-memory `120 requests / 15 min` IP rate limit on `/mcp`.
- Live header measurement (`RateLimit-Remaining`) confirmed that a single stateless `connectMcpClient` + `callTool` + `close` consumes **4 HTTP requests**, and a full agent turn (`connect` + `discoverTools` + 1 `callTool` + `close`) consumes **5 HTTP requests**.
- Reusing a single user-scoped `McpClient` across the 3 benchmark samples in `packages/evaluation/src/performance.ts` reduced `eval:full` MCP consumption from **82 HTTP requests** down to **76 HTTP requests** (42/120 remaining instead of 24/120).
- `packages/agent/src/mcp/client.ts` now surfaces HTTP `429` rate-limit errors explicitly without leaking tokens or headers.
- `packages/evaluation/src/performance.ts` now captures sanitized benchmark failure reasons (tokens/keys redacted) instead of swallowing errors.
- In `apps/api/src/server.ts`, `/api/eval` now uses its own `30 requests / 15 min` `evalLimiter` separate from `/api/auth`'s `authLimiter` so safety tests verifying `429` do not lock out real user authentication.

### Security measures

- Bearer tokens are SHA-256 hashed in PostgreSQL; all cart, order, profile, and conversation operations are scoped per authenticated user.
- `/api/eval/token` is guarded by `requireEvalAccess`: blocked (`403`) in `NODE_ENV=production` unless `EVAL_API_KEY` is configured and matched via constant-time comparison (`x-eval-api-key`).
- Dietary restrictions and fail-closed allergen verification are enforced server-side.
- Order previews use SHA-256 cart hashes; confirmations are atomic, single-use, expire after 10 minutes, invalidate on cart modification, and enforce explicit over-budget and `> ₹2,000` high-value confirmations.
- Both `/mcp` (`120/15m`) and `/api/auth` + `/api/eval` (`30/15m` each) enforce rate limiting.

## Browser & HTTP route verification

- All 9 Next.js routes (`/`, `/login`, `/register`, `/dashboard`, `/discover`, `/conversations`, `/orders`, `/profile`, `/settings`) returned `HTTP 200` on the running production web build.
- Live `POST /api/agent/stream` SSE verification against the compiled production API (`node dist/server.js`) returned `401` without auth, `400` on invalid input, and `HTTP 200` (`text/event-stream`) streaming `status:search_restaurants:requested`, `status:search_restaurants:executing`, `status:search_restaurants:succeeded`, text chunks, and `done` with no errors.
- Automated desktop (`1440×900`) and mobile (`390×844`) visual browser testing could **not** be executed because Chrome remote debugging (`DevToolsActivePort`) was unavailable. Visual layout, overflow, and modal positioning are classified as **NOT VERIFIED**.

## Final demo walkthrough

1. Run `pnpm build` (optional for dev mode).
2. Start services in order: `pnpm --filter api start`, `pnpm --filter mcp-server start`, `pnpm --filter web start`.
3. Open `http://localhost:3000`.
4. Register or log in with a test account (for example, vegetarian, Chennai, budget ₹500).
5. Visit `/profile` or `/settings` to confirm saved diet, allergen, city, budget and address preferences.
6. Open `/dashboard` and send a natural-language request (e.g., `"Find vegetarian restaurants in Bangalore"`).
7. Watch real-time streamed text and MCP tool execution indicators (`requested` → `executing` → `succeeded`).
8. Open `/discover` or continue in chat to explore restaurants and menus.
9. Add a compatible dish to the cart and verify persistence across navigation.
10. Modify item quantity in the cart and generate a backend order preview with a test delivery address.
11. Explicitly confirm the preview (and extra confirmation if over-budget or above ₹2,000) using test data only.
12. Open `/orders` to demonstrate order history, status tracking and timeline events.
13. Cancel the eligible test order and confirm its status updates to `CANCELLED`.

## Known limitations

- Live Gemini tests require a valid `GEMINI_API_KEY`.
- Live MCP/API tests require the Commerce API and MCP server to be running.
- The imported dataset uses `Bengaluru`; the API accepts `Bangalore` as an alias.
- The current dataset marks all dishes as allergen-unverified, so users with declared allergens receive no unsafe recommendations.
- Automated Chrome DevTools browser emulation was unavailable in this session (`DevToolsActivePort` not found).
- Stateless MCP requests remain subject to the `120 requests / 15 min` IP limit (`eval:full` uses 76 requests), so avoid running multiple live MCP suites back-to-back within the same 15-minute window.
- `apps/api/scripts/test-safety-live.ts` intentionally exhausts the isolated `/api/eval` limiter; run it after `eval:full`.
