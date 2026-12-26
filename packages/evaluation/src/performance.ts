import {
  connectMcpClient,
  createAgentFromEnv
} from "agent";

import type {
  LatencyMetrics,
  PerformanceReport
} from "./types.js";
import {
  apiRequest,
  createEvaluationToken
} from "./live.js";

function percentile(
  values: number[],
  percentileValue: number
) {
  const sorted = [...values].sort(
    (a, b) => a - b
  );
  const index = Math.min(
    sorted.length - 1,
    Math.ceil(
      percentileValue * sorted.length
    ) - 1
  );

  return sorted[index] ?? 0;
}

function metrics(
  durations: number[],
  failures: number
): LatencyMetrics {
  const samples = durations.length;
  const total = durations.reduce(
    (sum, value) => sum + value,
    0
  );

  return {
    samples,
    averageMs:
      samples === 0 ? 0 : total / samples,
    medianMs:
      percentile(durations, 0.5),
    p95Ms:
      percentile(durations, 0.95),
    successRate:
      samples + failures === 0
        ? 0
        : samples /
          (samples + failures),
    failureCount: failures
  };
}

async function measure(
  operation: () => Promise<void>,
  count: number
) {
  const durations: number[] = [];
  let failures = 0;

  for (let index = 0; index < count; index += 1) {
    const startedAt = performance.now();

    try {
      await operation();
      durations.push(
        performance.now() - startedAt
      );
    } catch {
      failures += 1;
    }
  }

  return metrics(durations, failures);
}

async function measureAgent(
  token: string
) {
  const agent = createAgentFromEnv();
  const startedAt = performance.now();
  let firstEventMs:
    | number
    | undefined;

  for await (
    const event of agent.run(
      "evaluation-performance",
      token,
      "Find vegetarian restaurants in Chennai"
    )
  ) {
    if (firstEventMs === undefined) {
      firstEventMs =
        performance.now() - startedAt;
    }

    if (event.type === "error") {
      throw new Error(event.message);
    }
  }

  return {
    total:
      performance.now() - startedAt,
    firstEvent:
      firstEventMs ?? 0
  };
}

async function measureAgentSamples(
  token: string,
  count: number
) {
  const responseDurations: number[] = [];
  const firstEventDurations: number[] = [];
  let failures = 0;

  for (let index = 0; index < count; index += 1) {
    try {
      const result =
        await measureAgent(token);
      responseDurations.push(result.total);
      firstEventDurations.push(
        result.firstEvent
      );
    } catch {
      failures += 1;
    }
  }

  return {
    response:
      metrics(responseDurations, failures),
    firstEvent:
      metrics(firstEventDurations, failures)
  };
}

export async function evaluatePerformanceLive(
  configured: boolean
): Promise<PerformanceReport> {
  if (!configured) {
    return {};
  }

  const token =
    await createEvaluationToken();
  const agentMeasurements =
    await measureAgentSamples(token, 1);

  const mcpMeasurements =
    await measure(
      async () => {
        const client =
          await connectMcpClient({
            url: process.env.MCP_SERVER_URL!,
            token
          });

        try {
          await client.callTool(
            "search_restaurants",
            { city: "Chennai" }
          );
        } finally {
          await client.close();
        }
      },
      3
    );

  const apiMeasurements =
    await measure(
      async () => {
        const result = await apiRequest(
          "/api/restaurants?city=Chennai",
          { token }
        );

        if (result.status !== 200) {
          throw new Error(
            "Commerce API performance request failed"
          );
        }
      },
      3
    );

  const e2eMeasurements =
    await measure(
      async () => {
        const freshToken =
          await createEvaluationToken();
        const search =
          await apiRequest(
            "/api/restaurants?city=Chennai",
            { token: freshToken }
          );
        const restaurant =
          search.payload.data[0];
        const dish =
          restaurant.dishes[0];

        await apiRequest(
          "/api/cart/items",
          {
            token: freshToken,
            method: "POST",
            body: {
              dishId: dish.id,
              quantity: 1
            }
          }
        );
        const preview =
          await apiRequest(
            "/api/orders/preview",
            {
              token: freshToken,
              method: "POST",
              body: {
                deliveryAddress:
                  "Performance test address"
              }
            }
          );
        const placed =
          await apiRequest(
            "/api/orders/place",
            {
              token: freshToken,
              method: "POST",
              body: {
                confirmationId:
                  preview.payload.data
                    .confirmationId,
                confirmHighValue: false
              }
            }
          );
        const orderId =
          placed.payload.data.order.id;

        await apiRequest(
          `/api/orders/${orderId}`,
          { token: freshToken }
        );
        await apiRequest(
          `/api/orders/${orderId}/cancel`,
          {
            token: freshToken,
            method: "POST"
          }
        );
      },
      1
    );

  return {
    agentResponse:
      agentMeasurements.response,
    agentFirstEvent:
      agentMeasurements.firstEvent,
    mcpTool: mcpMeasurements,
    commerceApi: apiMeasurements,
    endToEnd: e2eMeasurements
  };
}
