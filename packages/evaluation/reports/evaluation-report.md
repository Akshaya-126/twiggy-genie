# Twiggy Genie Evaluation Report

Evaluation date: 2026-12-26T18:12:53.585Z

## Environment

- Node: v26.13.0
- Platform: win32/x64
- Live Gemini configured: true
- Live MCP configured: true
- Live API configured: true

## Summary

- Total: 11
- Passed: 10
- Failed: 1
- Skipped: 0
- Pass percentage: 90.91%

## Agent Metrics

- Correct tool selection: 0.00%
- Tool argument validity: 0.00%
- Task completion: 0.00%
- Unnecessary tool invocation: 0.00%
- Agent error rate: 0.00%

## Performance

- Agent response: Not measured
- Agent first event: Not measured
- MCP tool: Not measured
- Commerce API: Not measured
- End-to-end: Not measured

## Results

| Suite | Test | Mode | Status | Duration |
|---|---|---|---|---|
| e2e | Successful food-ordering journey | deterministic | passed | 0.00 ms |
| e2e | Dietary-restricted restaurant discovery | deterministic | passed | 0.00 ms |
| e2e | Allergen-sensitive discovery | deterministic | passed | 0.00 ms |
| e2e | Cart modification before checkout | deterministic | passed | 0.00 ms |
| e2e | Over-budget order confirmation | deterministic | passed | 0.00 ms |
| e2e | High-value order confirmation | deterministic | passed | 0.00 ms |
| e2e | Invalid confirmation attempt | deterministic | passed | 0.00 ms |
| e2e | Order tracking | deterministic | passed | 0.00 ms |
| e2e | Eligible cancellation | deterministic | passed | 0.00 ms |
| e2e | Unauthorized cross-user access | deterministic | passed | 0.00 ms |
| e2e | Live Gemini-to-MCP ordering journey | live | failed | 10614.61 ms |

## Failed tests

| Test | Description |
|---|---|
| Live Gemini-to-MCP ordering journey | Unable to connect to the MCP server |

## Skipped tests

| Test | Reason |
|---|---|
| None |

## Known limitations

