export class AgentError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "configuration"
      | "gemini"
      | "mcp"
      | "tool"
      | "confirmation"
      | "validation",
    options?: {
      cause?: unknown;
    }
  ) {
    super(message);
    this.name = "AgentError";

    if (options?.cause !== undefined) {
      this.cause = options.cause;
    }
  }
}
