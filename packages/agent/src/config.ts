import "dotenv/config";

import { AgentError } from "./errors.js";
import {
  AgentOrchestrator
} from "./agent/orchestrator.js";
import {
  createGeminiClient
} from "./gemini/client.js";
import {
  connectMcpClient
} from "./mcp/client.js";

export function createAgentFromEnv(): AgentOrchestrator {
  const apiKey = process.env.GEMINI_API_KEY;
  const mcpUrl = process.env.MCP_SERVER_URL;

  if (!apiKey) {
    throw new AgentError(
      "Gemini API key is not configured",
      "configuration"
    );
  }

  if (!mcpUrl) {
    throw new AgentError(
      "MCP server URL is not configured",
      "configuration"
    );
  }

  return new AgentOrchestrator({
    gemini: createGeminiClient({
      apiKey,
      model:
        process.env.GEMINI_MODEL ??
        "gemini-2.5-flash"
    }),
    mcpUrl,
    connectMcp: async (url, token) =>
      connectMcpClient({ url, token })
  });
}
