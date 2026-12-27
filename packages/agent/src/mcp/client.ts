import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

import { AgentError } from "../errors.js";
import type { ToolDefinition } from "../types.js";

export interface McpClient {
  discoverTools(): Promise<ToolDefinition[]>;
  callTool(
    name: string,
    args: Record<string, unknown>
  ): Promise<Record<string, unknown>>;
  close(): Promise<void>;
}

export type McpConnectionConfig = {
  url: string;
  token: string;
};

function parseToolResult(
  result: {
    isError?: boolean;
    structuredContent?: Record<string, unknown>;
    content?: Array<{ type: string; text?: string }>;
  }
): Record<string, unknown> {
  if (result.isError) {
    throw new AgentError(
      "MCP tool execution failed",
      "tool"
    );
  }

  if (result.structuredContent) {
    return result.structuredContent;
  }

  const text = result.content?.find(
    (item) => item.type === "text"
  )?.text;

  if (!text) {
    throw new AgentError(
      "MCP tool returned no readable result",
      "tool"
    );
  }

  try {
    const payload = JSON.parse(text);

    if (
      typeof payload !== "object" ||
      payload === null ||
      Array.isArray(payload)
    ) {
      throw new Error("Invalid tool payload");
    }

    return payload as Record<string, unknown>;
  } catch {
    throw new AgentError(
      "MCP tool returned an invalid result",
      "tool"
    );
  }
}

export async function connectMcpClient(
  config: McpConnectionConfig
): Promise<McpClient> {
  const client = new Client({
    name: "twiggy-genie-agent",
    version: "1.0.0"
  });

  let transport: StreamableHTTPClientTransport;

  try {
    transport = new StreamableHTTPClientTransport(
      new URL(config.url),
      {
        requestInit: {
          headers: {
            authorization: `Bearer ${config.token}`
          }
        }
      }
    );
  } catch {
    throw new AgentError(
      "Invalid MCP server URL",
      "configuration"
    );
  }

  try {
    await client.connect(transport);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : String(error);
    const code =
      typeof error === "object" &&
      error !== null &&
      "code" in error
        ? Number((error as { code?: unknown }).code)
        : undefined;

    if (
      code === 429 ||
      /\b429\b|too many requests|rate limit/i.test(message)
    ) {
      throw new AgentError(
        "MCP server rate limit exceeded (HTTP 429). Please retry shortly.",
        "mcp"
      );
    }

    throw new AgentError(
      "Unable to connect to the MCP server",
      "mcp"
    );
  }

  return {
    async discoverTools() {
      try {
        const result = await client.listTools();

        return result.tools.map((tool) => ({
          name: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema
        }));
      } catch {
        throw new AgentError(
          "Unable to discover MCP tools",
          "mcp"
        );
      }
    },

    async callTool(name, args) {
      try {
        const result = await client.callTool({
          name,
          arguments: args
        });

        return parseToolResult(
          result as unknown as Parameters<
            typeof parseToolResult
          >[0]
        );
      } catch (error) {
        if (error instanceof AgentError) throw error;

        throw new AgentError(
          "MCP tool execution failed",
          "tool"
        );
      }
    },

    async close() {
      await client.close();
    }
  };
}
