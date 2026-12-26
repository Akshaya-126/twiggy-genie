
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import rateLimit from "express-rate-limit";
import type {
  NextFunction,
  Request,
  Response
} from "express";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

import { registerCommerceTools } from "./tools.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 4001;

app.use(cors());
app.use(express.json({ limit: "32kb" }));

app.use(
  "/mcp",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: "Too many MCP requests. Please try again later."
    }
  })
);

function createMcpServer() {
  const server = new McpServer({
    name: "twiggy-genie",
    version: "1.0.0",
  });

  registerCommerceTools(server);

  return server;
}

app.get("/health", (_req, res) => {
  res.json({
    status: "healthy",
    service: "twiggy-genie-mcp-server",
  });
});

// Stateless Streamable HTTP: create a fresh server and
// transport for every supported request.
app.all("/mcp", async (req, res) => {
  try {
    const mcpServer = createMcpServer();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    await mcpServer.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch {
    console.error("MCP request failed");

    if (!res.headersSent) {
      res.status(500).json({
        error: "Internal MCP server error",
      });
    }
  }
});

app.use(
  (
    error: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction
  ) => {
    const errorType =
      typeof error === "object" &&
      error !== null &&
      "type" in error
        ? error.type
        : undefined;

    if (
      error instanceof SyntaxError ||
      errorType === "entity.too.large"
    ) {
      res.status(400).json({
        error: "Invalid MCP request"
      });
      return;
    }

    res.status(500).json({
      error: "Internal MCP server error"
    });
  }
);

app.listen(PORT, () => {
  console.log(`Twiggy MCP server running at http://localhost:${PORT}`);
  console.log(`MCP endpoint: http://localhost:${PORT}/mcp`);
  console.log(`Health endpoint: http://localhost:${PORT}/health`);
});
