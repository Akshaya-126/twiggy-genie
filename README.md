# Twiggy Genie 🍔

### Your AI-powered conversational food-ordering assistant

Twiggy Genie is an AI-first conversational food-ordering application powered by **Google Gemini and the Model Context Protocol (MCP)**. It allows users to discover restaurants, explore menus, manage shopping carts, and complete checkout through natural-language conversations.

Instead of implementing food-ordering logic inside the frontend or relying on an AI model to perform transactions directly, Twiggy Genie uses a modular architecture in which a Gemini-powered agent interacts with dedicated MCP tools, backed by an authenticated Express Commerce API.

Dietary preferences, allergen restrictions, budget limits, and order-confirmation requirements are enforced by the backend rather than trusted to the AI model.

---

## 1. Architecture

Twiggy Genie follows a layered, service-oriented architecture with a Next.js frontend, Gemini agent, MCP server, Commerce API, and PostgreSQL database.

### High-level system architecture

```mermaid
flowchart TB
    U(["User"])

    subgraph FRONTEND["Presentation Layer"]
        WEB["Next.js 16 Web Application"]
        STREAM["API Route: /api/agent/stream"]
        UI["Chat Interface · Dashboard · Cart · Orders"]
    end

    subgraph AI["AI Orchestration Layer"]
        AGENT["Gemini AI Agent"]
        GEMINI["Google Gemini 2.5 Flash"]
        HISTORY["Conversation Context"]
    end

    subgraph MCP["MCP Integration Layer"]
        MCPCLIENT["MCP Client"]
        SERVER["MCP Server"]
        TOOLS["Eight MCP Tools"]
    end

    subgraph BACKEND["Business Logic Layer"]
        API["Express Commerce API"]
        AUTH["Authentication & Authorization"]
        SAFETY["Dietary · Allergen · Budget Validation"]
        ORDER["Order Preview & Confirmation"]
    end

    subgraph DATA["Persistence Layer"]
        PRISMA["Prisma ORM"]
        DB[("Neon PostgreSQL")]
    end

    U --> WEB
    WEB --> UI
    WEB --> STREAM
    STREAM --> AGENT
    AGENT <--> GEMINI
    AGENT <--> HISTORY
    AGENT --> MCPCLIENT
    MCPCLIENT <-->|Streamable HTTP| SERVER
    SERVER --> TOOLS
    TOOLS --> API
    API --> AUTH
    API --> SAFETY
    API --> ORDER
    AUTH --> PRISMA
    SAFETY --> PRISMA
    ORDER --> PRISMA
    PRISMA <--> DB

    SERVER -. "Tool results" .-> MCPCLIENT
    MCPCLIENT -. "Results" .-> AGENT
    AGENT -. "Streamed response" .-> STREAM
    STREAM -. "SSE events" .-> WEB
```

### Request lifecycle

1. The user submits a natural-language request through the Next.js chat interface.
2. The frontend sends an authenticated request to `/api/agent/stream`.
3. The Next.js API route invokes the Gemini agent package and streams response events.
4. Gemini interprets the request and selects the appropriate MCP tool.
5. The agent connects to the MCP server through Streamable HTTP using the user's bearer token.
6. The MCP server validates tool inputs and forwards the operation to the Commerce API.
7. The Commerce API performs authentication, authorization, dietary checks, allergen validation, budget validation, and order-confirmation checks.
8. Prisma communicates with Neon PostgreSQL to retrieve or persist application data.
9. Results travel back through MCP and the Gemini agent.
10. The frontend displays streamed responses and tool execution statuses. Success is displayed only after the corresponding operation has returned a successful result.

---

## 2. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript |
| AI orchestration | Google Gemini, `@google/genai` |
| Agent communication | Model Context Protocol |
| MCP transport | Streamable HTTP |
| Backend | Node.js, Express, TypeScript |
| Validation | Zod |
| Database | Neon PostgreSQL |
| ORM | Prisma |
| Authentication | Bearer tokens, SHA-256 token hashing |
| Monorepo | pnpm workspaces |
| Evaluation | Custom TypeScript evaluation framework |
| Reports | JSON and Markdown |

---

## 3. Project Structure

```text
twiggy-genie/
│
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── routes/
│   │   │   ├── middleware/
│   │   │   └── server.ts
│   │   ├── scripts/
│   │   └── package.json
│   │
│   ├── mcp-server/
│   │   ├── src/
│   │   │   ├── tools/
│   │   │   ├── commerce-api.ts
│   │   │   └── server.ts
│   │   ├── scripts/
│   │   └── package.json
│   │
│   └── web/
│       ├── app/
│       │   ├── api/
│       │   │   └── agent/
│       │   │       └── stream/
│       │   ├── dashboard/
│       │   ├── discover/
│       │   ├── conversations/
│       │   ├── orders/
│       │   └── settings/
│       └── package.json
│
├── packages/
│   ├── agent/
│   │   └── src/
│   │       ├── agent/
│   │       ├── gemini/
│   │       └── mcp/
│   │
│   ├── database/
│   │   └── prisma/
│   │       ├── schema.prisma
│   │       ├── migrations/
│   │       └── seed/
│   │
│   └── evaluation/
│       ├── src/
│       └── reports/
│
├── dataset/
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
└── vercel.json
```

### Component responsibilities

**Web Application — `apps/web`**

- Responsive Next.js application.
- Registration, login, and user dashboard.
- Natural-language conversational interface.
- Restaurant and menu discovery.
- Cart and checkout interface.
- Order history and tracking.
- Streaming agent responses and visible tool execution states.

**Commerce API — `apps/api`**

- Central business logic and data access layer.
- User authentication and authorization.
- Profile and preference management.
- Restaurant and menu endpoints.
- Cart management.
- Order preview, placement, tracking, and cancellation.
- Dietary, allergen, budget, and confirmation validation.

**MCP Server — `apps/mcp-server`**

- Exposes Commerce API capabilities as MCP tools.
- Uses Streamable HTTP transport.
- Validates tool arguments.
- Forwards user bearer tokens to the Commerce API.
- Returns structured tool results to the agent.

**AI Agent — `packages/agent`**

- Integrates the Google Gemini SDK.
- Maintains conversational orchestration.
- Selects appropriate MCP tools.
- Handles tool execution and results.
- Supports streamed responses.
- Enforces explicit confirmation interactions for sensitive operations.

**Database — `packages/database`**

- Prisma schema and migrations.
- Database client and seed utilities.
- PostgreSQL persistence through Neon.

**Evaluation Framework — `packages/evaluation`**

- Deterministic and live test suites.
- Agent and MCP evaluations.
- Safety and end-to-end tests.
- Performance measurements.
- JSON and Markdown evaluation reports.

---

## 4. MCP Tools

Twiggy Genie exposes eight tools through its MCP server.

| Tool | Responsibility |
|---|---|
| `search_restaurants` | Discover restaurants using supported search criteria. |
| `get_menu` | Retrieve restaurant menu information. |
| `add_to_cart` | Add dishes to the authenticated user's cart. |
| `view_cart` | Retrieve the current user's cart. |
| `preview_order` | Generate an order preview and confirmation ID. |
| `place_order` | Place an order after validating confirmation. |
| `track_order` | Retrieve order status and tracking information. |
| `cancel_order` | Cancel an eligible order with explicit confirmation. |

The agent discovers available tools through MCP rather than duplicating their implementations.

### Example interaction

```text
User:
Find vegetarian restaurants in Chennai
under ₹500.

Gemini Agent:
Understands the request.

MCP:
search_restaurants(city="Chennai")

Commerce API:
Applies authentication and preference validation.

Gemini Agent:
Presents suitable restaurant options.

User:
Add the first dish to my cart.

MCP:
add_to_cart(dishId, quantity)

Commerce API:
Validates and updates the cart.

Gemini Agent:
Confirms the successful operation.
```

---

## 5. Main Features

### Conversational food discovery
- Natural-language restaurant search.
- Menu exploration.
- Context-aware agent responses.
- Streaming responses and tool execution indicators.

### User preferences
- Vegetarian, eggetarian, non-vegetarian, and Jain preferences.
- Allergen preferences.
- Preferred city.
- Budget.
- Delivery address.

### Cart management
- Add dishes.
- Update quantities.
- Remove items.
- View persisted cart contents.

### Secure checkout
- Backend-generated order previews.
- Confirmation IDs tied to the user and cart contents.
- Explicit order confirmation.
- Additional confirmation for over-budget and high-value orders.
- Order tracking and eligible cancellation.

### User isolation
- User-specific carts.
- User-specific orders.
- Authenticated operations.
- Conversation and profile isolation.

---

## 6. Security and Safety

Security-critical operations are enforced by the backend.

| Area | Implementation |
|---|---|
| Authentication | Bearer token authentication |
| Token storage | SHA-256 token hashing in PostgreSQL |
| User isolation | User-scoped cart, order, profile, and conversation operations |
| Input validation | Zod schemas |
| Dietary safety | Server-side dietary restriction validation |
| Allergen safety | Fail-closed handling of unverified allergen information |
| Order confirmation | Backend-generated confirmation IDs |
| Confirmation expiry | 10-minute expiration |
| Cart integrity | SHA-256 cart-content hashes |
| Confirmation reuse | Atomic, single-use confirmation consumption |
| MCP rate limiting | 120 requests per 15 minutes |
| API rate limiting | Separate authentication and evaluation limiters |

### Order confirmation safeguards

Order placement is not performed merely because the AI model suggests it.

The backend requires a valid preview confirmation. Confirmation IDs are:

- Bound to the authenticated user.
- Bound to the cart contents.
- Invalidated when the cart changes.
- Expired after 10 minutes.
- Consumed atomically and only once.

Additional confirmation is required for applicable over-budget and high-value orders above ₹2,000.

### Allergen safety

The current imported dataset has unverified allergen information. Therefore, users with declared allergens do not receive recommendations that rely on unverified allergen data.

The system does not treat missing allergen information as proof that a dish is safe.

---

## 7. Prerequisites

- Node.js 22 or newer.
- pnpm 10.
- Neon PostgreSQL database.
- Google Gemini API key for live AI functionality.

## 8. Installation

Clone the repository:

```bash
git clone https://github.com/Akshaya-126/twiggy-genie.git
cd twiggy-genie
```

Install dependencies:

```bash
pnpm install
```

## 9. Environment Configuration

Configure the environment variables for the respective services.

### Agent — `packages/agent/.env`

```env
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
MCP_SERVER_URL=http://localhost:4001/mcp
```

### Frontend — `apps/web/.env.local`

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_AGENT_URL=/api/agent/stream
```

### MCP Server

```env
COMMERCE_API_URL=http://localhost:4000
```

### Evaluation API access

```env
EVAL_API_KEY=
```

The evaluation API key is optional in development. In production, `/api/eval/token` is blocked unless `EVAL_API_KEY` is configured and the matching key is supplied.

### Database

Configure the database connection variables in the database package's environment configuration:

```env
DATABASE_URL=
DIRECT_URL=
```

Use the pooled connection for application access and the direct connection where Prisma migrations require it.

**Important:** Never commit `.env` files, API keys, database passwords, access tokens, or other secrets to GitHub.

For deployment, configure secrets through the hosting provider's environment-variable settings and configure internal service bindings separately.

---

## 10. Database Setup

Generate the Prisma client:

```bash
pnpm --filter database exec prisma generate
```

Apply migrations:

```bash
pnpm --filter database exec prisma migrate deploy
```

Validate the schema:

```bash
pnpm --filter database exec prisma validate
```

Check migration status:

```bash
pnpm --filter database exec prisma migrate status
```

The current development database already contains the imported restaurant and dish dataset. Avoid changing imported records merely to make safety tests pass.

---

## 11. Running the Application

Build the monorepo:

```bash
pnpm build
```

Start the services in the following order.

**Terminal 1 — Commerce API**

```bash
pnpm --filter api start
```

**Terminal 2 — MCP Server**

```bash
pnpm --filter mcp-server start
```

**Terminal 3 — Next.js Web Application**

```bash
pnpm --filter web start
```

### Local service endpoints

| Service | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Commerce API | http://localhost:4000 |
| MCP endpoint | http://localhost:4001/mcp |
| Agent streaming | http://localhost:3000/api/agent/stream |

For development, use the corresponding `dev` scripts instead of production `start` scripts.

---

## 12. Testing and Evaluation

Twiggy Genie includes unit tests, integration tests, live API checks, agent evaluations, MCP evaluations, and performance benchmarks.

### Main verification commands

```bash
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

Run the API safety script after the full evaluation because it intentionally exercises the isolated evaluation rate limiter.

### Individual evaluation suites

```bash
pnpm --filter evaluation eval:unit
pnpm --filter evaluation eval:agent
pnpm --filter evaluation eval:mcp
pnpm --filter evaluation eval:safety
pnpm --filter evaluation eval:e2e
pnpm --filter evaluation eval:performance
```

### MCP Inspector testing

The MCP server also includes an Inspector-based integration test:

```bash
pnpm --filter mcp-server exec tsx scripts/test-inspector.ts
```

This test checks tool discovery, restaurant search, menu retrieval, cart operations, user isolation, order lifecycle, invalid inputs, and authentication rejection.

It requires the Commerce API and MCP server to be running, with evaluation-token access configured.

### Evaluation reports

The evaluation framework generates:

```text
packages/evaluation/reports/
├── evaluation-report.json
└── evaluation-report.md
```

These reports contain test results, metrics, and performance measurements.

---

## 13. M7 Verification Results

The latest recorded M7 regression run completed on **December 27, 2026**.

<details>
<summary>Full evaluation summary</summary>

| Metric | Result |
|---|---:|
| Total scenarios | 56 |
| Passed | 56 |
| Failed | 0 |
| Skipped | 0 |
| Pass percentage | 100% |

The 56 scenarios comprise 52 unique deterministic scenarios and four live suites.

</details>

### Agent evaluation

| Metric | Result |
|---|---:|
| Correct tool selection | 100.00% |
| Tool argument validity | 92.00% |
| Task completion | 100.00% |
| Unnecessary tool invocation | 0.00% |
| Agent error rate | 0.00% |

The 92% tool argument validity reflects two intentional negative mock scenarios involving invalid tool arguments and missing order confirmation.

### Unit and integration test results

| Component | Result |
|---|---:|
| API | 10/10 |
| Agent | 16/17 (1 environment-gated skip) |
| Web | 2/2 |
| Evaluation | 5/5 |
| Order confirmation expiry | 6/6 assertions |

Additional verification:

- Monorepo production build passed.
- API production startup passed.
- API health check reported a connected database.
- API safety script passed.
- Frontend ESLint passed.
- Prisma schema validation passed.
- Four database migrations were up to date.

### Performance measurements

The following values were recorded in the latest evaluation report.

| Operation | Average / Measured time |
|---|---:|
| Agent response | 3,347.07 ms |
| First streamed event | 961.35 ms |
| MCP tool execution | 447.12 ms average |
| Commerce API | 391.06 ms average |
| End-to-end response | 4,988.22 ms |

The agent and end-to-end measurements used one sample each. The MCP and Commerce API measurements used three samples each. These are recorded benchmark observations, not statistically established production latency guarantees.

---

## 14. MCP Rate-Limit Optimization

The MCP server enforces an in-memory limit of 120 requests per 15 minutes per IP.

Testing established that:

- A stateless MCP client connection, tool call, and close consume four HTTP requests.
- A complete agent turn involving connection, tool discovery, one tool call, and close consumes five HTTP requests.
- Reusing a user-scoped MCP client across benchmark samples reduced evaluation request consumption from 82 to 76 HTTP requests.
- The benchmark's remaining rate-limit allowance increased from 24 to 42 requests.

The MCP client also reports HTTP 429 rate-limit failures without exposing authentication tokens or headers.

The evaluation API has its own 30-request-per-15-minute limiter, separate from the authentication limiter. This prevents safety tests from unintentionally blocking normal login and signup operations.

---

## 15. Browser and HTTP Route Verification

The latest recorded production-build verification established:

- All nine Next.js routes returned HTTP 200.
- The agent streaming route returned HTTP 401 without authentication.
- Invalid streaming requests returned HTTP 400.
- Authenticated streaming returned HTTP 200 with `text/event-stream`.
- Tool execution events included `requested`, `executing`, and `succeeded`.
- The stream returned text chunks and a final `done` event without errors.

**Visual testing status:** Automated desktop and mobile browser emulation could not be completed because Chrome remote debugging was unavailable (`DevToolsActivePort` issue). Layout, overflow, and modal positioning remain not visually verified.

---

## 16. Demo Walkthrough

1. Start the Commerce API, MCP server, and frontend.
2. Open `http://localhost:3000`.
3. Register or log in with a test account.
4. Set preferences such as vegetarian diet, Chennai, budget ₹500, and a test delivery address.
5. Open the dashboard.
6. Ask the agent to discover vegetarian restaurants.
7. Observe the streamed response and MCP tool execution states.
8. Explore restaurant menus.
9. Add a compatible dish to the cart.
10. Review the cart and modify quantities.
11. Generate an order preview using a test delivery address.
12. Confirm the order, including any additional confirmation required.
13. Open the orders page and inspect order history and tracking.
14. Cancel an eligible test order and verify the updated status.

Use test accounts and test data only during demonstrations.

---

## 17. Known Limitations

- Live Gemini tests require a valid API key.
- Live API and MCP tests require running backend services.
- The imported dataset uses `Bengaluru`; the API supports `Bangalore` as an alias.
- All currently imported dishes have unverified allergen information. Users with declared allergens therefore receive no recommendations based on unverified safety data.
- MCP rate limits apply across requests from the same IP.
- Repeated live MCP evaluations should be spaced appropriately.
- Automated Chrome visual testing has not been verified.
- Performance results are based on small benchmark samples and should not be interpreted as production-scale load testing.

---

## 18. Future Improvements

- Verified allergen and ingredient metadata.
- More comprehensive restaurant and menu coverage.
- Improved MCP connection reuse and request efficiency.
- Expanded agent evaluation datasets.
- Automated desktop and mobile browser regression testing.
- Production monitoring, structured logging, and distributed rate limiting.
- More robust deployment health checks and service observability.

---

## 19. Project Links

- **GitHub Repository:** https://github.com/Akshaya-126/twiggy-genie

---

## Built with Gemini + MCP

Twiggy Genie demonstrates how conversational AI can interact with real application services through structured tool execution.

By combining Gemini's natural-language understanding, MCP's standardized tool integration, and backend-enforced business rules, the project turns conversational food discovery into a structured and safety-conscious ordering workflow.

**Twiggy Genie — Food ordering, powered by conversation.**
