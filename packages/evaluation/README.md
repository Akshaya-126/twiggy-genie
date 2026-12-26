# Twiggy Genie Evaluation Framework

The evaluation package produces reproducible JSON and Markdown reports for the
existing Gemini agent, MCP server, Commerce API, safety guardrails and end-to-end
ordering workflow.

## Commands

```powershell
pnpm --filter evaluation build
pnpm --filter evaluation test
pnpm --filter evaluation eval:unit
pnpm --filter evaluation eval:agent
pnpm --filter evaluation eval:mcp
pnpm --filter evaluation eval:safety
pnpm --filter evaluation eval:e2e
pnpm --filter evaluation eval:performance
pnpm --filter evaluation eval:full
```

## Prerequisites

- Install dependencies with `pnpm install`.
- Start the Commerce API on port 4000 for live API/MCP/e2e checks.
- Start the MCP server on port 4001 for live MCP/agent checks.
- Configure `GEMINI_API_KEY` in `packages/agent/.env` for live Gemini checks.
- The evaluation CLI loads `packages/agent/.env` automatically.

Optional environment variables:

```env
COMMERCE_API_URL=http://localhost:4000
MCP_SERVER_URL=http://localhost:4001/mcp
EVALUATION_REPORT_DIR=../../packages/evaluation/reports
```

Never place real API keys or bearer tokens in reports or source files.

## Result modes

- `mock`: deterministic agent behavior using mocked Gemini and MCP responses.
- `deterministic`: local policy and scenario checks.
- `live`: real Gemini, MCP or Commerce API execution.

Unavailable live prerequisites are reported as skipped. Failed live checks are
reported as failed and are never converted to passes.

## Reports

The default report directory is `packages/evaluation/reports`:

- `evaluation-report.json`: structured results and metrics.
- `evaluation-report.md`: readable report.

The report contains configuration booleans and measured values only. It never
contains bearer tokens, API keys, personal addresses or sensitive user data.
