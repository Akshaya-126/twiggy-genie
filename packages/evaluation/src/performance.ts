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

function formatErrorMessage(error: unknown): string {
  const raw =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : String(error);

  return raw
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/AIza[0-9A-Za-z_-]+/g, "[REDACTED]")
    .slice(0, 240);
}

function metrics(
  durations: number[],
  errors: string[]
): LatencyMetrics {
  const samples = durations.length;
  const failures = errors.length;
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
    failureCount: failures,
    ...(failures > 0 ? { errors } : {})
  };
}

async function measure(
  label: string,
  operation: () => Promise<void>,
  count: number
) {
  const durations: number[] = [];
  const errors: string[] = [];

  for (let index = 0; index < count; index += 1) {
    const startedAt = performance.now();

    try {
      await operation();
      durations.push(
        performance.now() - startedAt
      );
    } catch (error) {
      const message = formatErrorMessage(error);
      errors.push(`sample ${index + 1}: ${message}`);
      console.error(
        `[performance] ${label} sample ${index + 1}/${count} failed: ${message}`
      );
    }
  }

  return metrics(durations, errors);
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
  const errors: string[] = [];

  for (let index = 0; index < count; index += 1) {
    try {
      const result =
        await measureAgent(token);
      responseDurations.push(result.total);
      firstEventDurations.push(
        result.firstEvent
      );
    } catch (error) {
      const message = formatErrorMessage(error);
      errors.push(`sample ${index + 1}: ${message}`);
      console.error(
        `[performance] agent sample ${index + 1}/${count} failed: ${message}`
      );
    }
  }

  return {
    response:
      metrics(responseDurations, errors),
    firstEvent:
      metrics(firstEventDurations, errors)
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

  let mcpMeasurements: LatencyMetrics;

  try {
    const mcpClient = await connectMcpClient({
      url: process.env.MCP_SERVER_URL!,
      token
    });

    try {
      mcpMeasurements = await measure(
        "mcpTool",
        async () => {
          await mcpClient.callTool(
            "search_restaurants",
            { city: "Chennai" }
          );
        },
        3
      );
    } finally {
      await mcpClient.close();
    }
  } catch (error) {
    const message = formatErrorMessage(error);
    console.error(`[performance] mcpTool connect failed: ${message}`);
    mcpMeasurements = metrics([], [
      `sample 1: ${message}`,
      `sample 2: ${message}`,
      `sample 3: ${message}`
    ]);
  }

  const apiMeasurements =
    await measure(
      "commerceApi",
      async () => {
        const result = await apiRequest(
          "/api/restaurants?city=Chennai",
          { token }
        );

        if (result.status !== 200) {
          throw new Error(
            `Commerce API performance request failed (${result.status})`
          );
        }
      },
      3
    );

  const e2eMeasurements =
    await measure(
      "endToEnd",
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
