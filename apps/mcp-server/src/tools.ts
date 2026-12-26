import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { RequestHandlerExtra } from "@modelcontextprotocol/sdk/shared/protocol.js";
import type {
  CallToolResult,
  ServerNotification,
  ServerRequest
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

import {
  callCommerceApi,
  CommerceApiError
} from "./commerce-api.js";

type ToolExtra = RequestHandlerExtra<
  ServerRequest,
  ServerNotification
>;

const toolOutputSchema = z
  .object({
    success: z.boolean()
  })
  .passthrough();

function getBearerToken(extra: ToolExtra): string {
  const headers = extra.requestInfo?.headers;
  const rawAuthorization =
    headers?.authorization ?? headers?.Authorization;
  const authorization = Array.isArray(rawAuthorization)
    ? rawAuthorization[0]
    : rawAuthorization;

  if (
    typeof authorization !== "string" ||
    !/^Bearer\s+/i.test(authorization)
  ) {
    throw new CommerceApiError(
      "Authentication token required"
    );
  }

  const token = authorization.replace(/^Bearer\s+/i, "").trim();

  if (!token) {
    throw new CommerceApiError(
      "Authentication token required"
    );
  }

  return token;
}

function successResult(
  payload: Record<string, unknown>
): CallToolResult {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(payload, null, 2)
      }
    ],
    structuredContent: payload
  };
}

function errorResult(error: unknown): CallToolResult {
  const message =
    error instanceof CommerceApiError
      ? error.message
      : "Unexpected MCP tool error";

  return {
    content: [
      {
        type: "text",
        text: message
      }
    ],
    structuredContent: {
      success: false,
      error: message
    },
    isError: true
  };
}

async function executeTool(
  extra: ToolExtra,
  operation: (
    token: string
  ) => Promise<Record<string, unknown>>
): Promise<CallToolResult> {
  try {
    const token = getBearerToken(extra);
    const payload = await operation(token);
    return successResult(payload);
  } catch (error) {
    return errorResult(error);
  }
}

function buildSearchQuery(input: {
  city?: string;
  cuisine?: string;
  budget?: number;
  minRating?: number;
  maxPrice?: number;
  maxDistance?: number;
}) {
  const query = new URLSearchParams();

  if (input.city !== undefined) query.set("city", input.city);
  if (input.cuisine !== undefined) {
    query.set("cuisine", input.cuisine);
  }
  if (input.minRating !== undefined) {
    query.set("minRating", String(input.minRating));
  }
  const maxPrice = input.budget ?? input.maxPrice;

  if (maxPrice !== undefined) {
    query.set("maxPrice", String(maxPrice));
  }
  if (input.maxDistance !== undefined) {
    query.set("maxDistance", String(input.maxDistance));
  }

  const queryString = query.toString();
  return queryString ? `?${queryString}` : "";
}

export function registerCommerceTools(server: McpServer) {
  server.registerTool(
    "search_restaurants",
    {
      description:
        "Search for restaurants compatible with the authenticated user's food preferences.",
      outputSchema: toolOutputSchema,
      inputSchema: {
        city: z.string().trim().min(1).optional(),
        cuisine: z.string().trim().min(1).optional(),
        budget: z.number().positive().optional(),
        minRating: z.number().min(0).max(5).optional(),
        maxPrice: z.number().positive().optional(),
        maxDistance: z.number().positive().optional()
      }
    },
    async (input, extra) =>
      executeTool(extra, (token) =>
        callCommerceApi(
          token,
          `/api/restaurants${buildSearchQuery(input)}`
        )
      )
  );

  server.registerTool(
    "get_menu",
    {
      description:
        "Get a restaurant menu filtered for the authenticated user's food preferences.",
      outputSchema: toolOutputSchema,
      inputSchema: {
        restaurantId: z.string().trim().min(1)
      }
    },
    async (input, extra) =>
      executeTool(extra, (token) =>
        callCommerceApi(
          token,
          `/api/restaurants/${encodeURIComponent(input.restaurantId)}/menu`
        )
      )
  );

  server.registerTool(
    "add_to_cart",
    {
      description:
        "Add a compatible dish to the authenticated user's cart.",
      outputSchema: toolOutputSchema,
      inputSchema: {
        dishId: z.string().trim().min(1),
        quantity: z.number().int().min(1).max(20).default(1)
      }
    },
    async (input, extra) =>
      executeTool(extra, (token) =>
        callCommerceApi(token, "/api/cart/items", {
          method: "POST",
          body: {
            dishId: input.dishId,
            quantity: input.quantity
          }
        })
      )
  );

  server.registerTool(
    "view_cart",
    {
      description:
        "View the authenticated user's current cart.",
      outputSchema: toolOutputSchema,
      inputSchema: {}
    },
    async (_input, extra) =>
      executeTool(extra, (token) =>
        callCommerceApi(token, "/api/cart")
      )
  );

  server.registerTool(
    "preview_order",
    {
      description:
        "Preview the authenticated user's order and obtain a confirmation ID.",
      outputSchema: toolOutputSchema,
      inputSchema: {
        deliveryAddress: z.string().trim().min(5).max(500)
      }
    },
    async (input, extra) =>
      executeTool(extra, (token) =>
        callCommerceApi(token, "/api/orders/preview", {
          method: "POST",
          body: {
            deliveryAddress: input.deliveryAddress
          }
        })
      )
  );

  server.registerTool(
    "place_order",
    {
      description:
        "Place an order using a valid single-use confirmation ID.",
      outputSchema: toolOutputSchema,
      inputSchema: {
        confirmationId: z.string().trim().min(1),
        confirmed: z.literal(true),
        confirmHighValue: z.boolean().default(false)
      }
    },
    async (input, extra) =>
      executeTool(extra, (token) =>
        callCommerceApi(token, "/api/orders/place", {
          method: "POST",
          body: {
            confirmationId: input.confirmationId,
            confirmHighValue: input.confirmHighValue
          }
        })
      )
  );

  server.registerTool(
    "track_order",
    {
      description:
        "Track an order owned by the authenticated user.",
      outputSchema: toolOutputSchema,
      inputSchema: {
        orderId: z.string().trim().min(1)
      }
    },
    async (input, extra) =>
      executeTool(extra, (token) =>
        callCommerceApi(
          token,
          `/api/orders/${encodeURIComponent(input.orderId)}`
        )
      )
  );

  server.registerTool(
    "cancel_order",
    {
      description:
        "Cancel an eligible order owned by the authenticated user.",
      outputSchema: toolOutputSchema,
      inputSchema: {
        orderId: z.string().trim().min(1),
        confirmed: z.literal(true)
      }
    },
    async (input, extra) =>
      executeTool(extra, (token) =>
        callCommerceApi(
          token,
          `/api/orders/${encodeURIComponent(input.orderId)}/cancel`,
          { method: "POST" }
        )
      )
  );
}
