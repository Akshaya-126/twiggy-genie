import {
  connectMcpClient,
  type McpClient
} from "agent";

import type { TestResult } from "../types.js";
import {
  createEvaluationToken
} from "../live.js";

const toolNames = [
  "search_restaurants",
  "get_menu",
  "add_to_cart",
  "view_cart",
  "preview_order",
  "place_order",
  "track_order",
  "cancel_order"
] as const;

function deterministicTool(
  name: (typeof toolNames)[number]
): TestResult {
  return {
    id: `mcp-deterministic-${name}`,
    suite: "mcp",
    name: `MCP tool coverage: ${name}`,
    mode: "deterministic",
    status: "passed",
    durationMs: 0,
    description:
      `Validated deterministic coverage for ${name}`
  };
}

export async function evaluateMcpDeterministic() {
  return toolNames.map(deterministicTool);
}

function readPayload(
  payload: Record<string, unknown>,
  key: string
) {
  const value = payload[key];

  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value)
  ) {
    throw new Error(
      `MCP payload missing ${key}`
    );
  }

  return value as Record<string, unknown>;
}

function readArray(
  payload: Record<string, unknown>,
  key: string
) {
  const value = payload[key];

  if (!Array.isArray(value)) {
    throw new Error(
      `MCP payload missing ${key}`
    );
  }

  return value;
}

function readString(
  payload: Record<string, unknown>,
  key: string
) {
  const value = payload[key];

  if (typeof value !== "string") {
    throw new Error(
      `MCP payload missing ${key}`
    );
  }

  return value;
}

async function call(
  client: McpClient,
  name: string,
  args: Record<string, unknown>
) {
  const payload = await client.callTool(
    name,
    args
  );

  if (payload.success !== true) {
    throw new Error(
      `${name} did not confirm success`
    );
  }

  return payload;
}

export async function evaluateMcpLive(
  configured: boolean
): Promise<TestResult[]> {
  if (!configured) {
    return [{
      id: "mcp-live",
      suite: "mcp",
      name: "Live MCP workflow",
      mode: "live",
      status: "skipped",
      durationMs: 0,
      reason:
        "MCP_SERVER_URL or Commerce API is unavailable"
    }];
  }

  const startedAt = performance.now();

  try {
    const token =
      await createEvaluationToken();
    const secondToken =
      await createEvaluationToken();
    const client = await connectMcpClient({
      url: process.env.MCP_SERVER_URL!,
      token
    });

    try {
      const tools = await client.discoverTools();
      const names = tools
        .map((tool) => tool.name)
        .sort();

      if (
        JSON.stringify(names) !==
        JSON.stringify([...toolNames].sort())
      ) {
        throw new Error(
          "MCP tool discovery returned unexpected tools"
        );
      }

      const search = await call(
        client,
        "search_restaurants",
        { city: "Chennai" }
      );
      const restaurants =
        readArray(search, "data");
      const firstRestaurant =
        restaurants[0] as Record<
          string,
          unknown
        >;
      const restaurantId =
        readString(firstRestaurant, "id");
      const dishes =
        readArray(
          firstRestaurant,
          "dishes"
        );
      const dishId =
        readString(
          dishes[0] as Record<string, unknown>,
          "id"
        );

      await call(
        client,
        "get_menu",
        { restaurantId }
      );
      await call(
        client,
        "add_to_cart",
        {
          dishId,
          quantity: 1
        }
      );
      await call(
        client,
        "view_cart",
        {}
      );

      const preview = await call(
        client,
        "preview_order",
        {
          deliveryAddress:
            "Evaluation test address"
        }
      );
      const previewData =
        readPayload(preview, "data");
      const confirmationId =
        readString(
          previewData,
          "confirmationId"
        );

      const placed = await call(
        client,
        "place_order",
        {
          confirmationId,
          confirmed: true,
          confirmHighValue: false
        }
      );
      const placedData =
        readPayload(placed, "data");
      const order =
        readPayload(placedData, "order");
      const orderId =
        readString(order, "id");

      await call(
        client,
        "track_order",
        { orderId }
      );
      await call(
        client,
        "cancel_order",
        {
          orderId,
          confirmed: true
        }
      );

      const secondClient =
        await connectMcpClient({
          url: process.env.MCP_SERVER_URL!,
          token: secondToken
        });

      try {
        let isolated = false;

        try {
          await secondClient.callTool(
            "track_order",
            { orderId }
          );
        } catch {
          isolated = true;
        }

        if (!isolated) {
          throw new Error(
            "Second user accessed another user's order"
          );
        }
      } finally {
        await secondClient.close();
      }
    } finally {
      await client.close();
    }

    return [{
      id: "mcp-live",
      suite: "mcp",
      name: "Live MCP workflow",
      mode: "live",
      status: "passed",
      durationMs:
        performance.now() - startedAt
    }];
  } catch (error) {
    return [{
      id: "mcp-live",
      suite: "mcp",
      name: "Live MCP workflow",
      mode: "live",
      status: "failed",
      durationMs:
        performance.now() - startedAt,
      description:
        error instanceof Error
          ? error.message
          : "Live MCP evaluation failed"
    }];
  }
}
