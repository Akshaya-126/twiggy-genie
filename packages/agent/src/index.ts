export {
  createGeminiClient
} from "./gemini/client.js";
export type {
  GeminiStreamClient,
  GeminiStreamParams,
  GeminiChunk
} from "./gemini/client.js";

export {
  connectMcpClient
} from "./mcp/client.js";
export type {
  McpClient,
  McpConnectionConfig
} from "./mcp/client.js";

export {
  AgentOrchestrator
} from "./agent/orchestrator.js";
export {
  createAgentFromEnv
} from "./config.js";
export {
  ConversationManager
} from "./agent/conversation.js";

export {
  AgentError
} from "./errors.js";

export type {
  AgentEvent,
  ConversationMessage,
  ConversationState,
  ToolDefinition
} from "./types.js";
