
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 4001;

// Express configuration
app.use(cors());
app.use(express.json());

// Create MCP server
const mcpServer = new McpServer({
  name: "twiggy-genie",
  version: "1.0.0",
});

// Temporary test tool
mcpServer.registerTool(
  "ping",
  {
    description: "Check whether the Twiggy Genie MCP server is responding.",
    inputSchema: {},
  },
  async () => ({
    content: [
      {
        type: "text",
        text: "Twiggy Genie MCP server is working!",
      },
    ],
  })
);

// Create stateless Streamable HTTP transport
const transport = new StreamableHTTPServerTransport({
  sessionIdGenerator: undefined,
});

// Health endpoint
app.get("/health", (_req, res) => {
  res.json({
    status: "healthy",
    service: "twiggy-genie-mcp-server",
  });
});

// MCP endpoint
app.all("/mcp", async (req, res) => {
  try {
    await transport.handleRequest(
      req,
      res,
      req.method === "POST" ? req.body : undefined
    );
  } catch (error) {
    console.error("MCP request error:", error);

    if (!res.headersSent) {
      res.status(500).json({
        error: "Internal MCP server error",
      });
    }
  }
});

// Start server
async function startServer() {
  await mcpServer.connect(transport);

  app.listen(PORT, () => {
    console.log(`Twiggy MCP server running at http://localhost:${PORT}`);
    console.log(`MCP endpoint: http://localhost:${PORT}/mcp`);
    console.log(`Health endpoint: http://localhost:${PORT}/health`);
  });
}

startServer().catch((error) => {
  console.error("Failed to start MCP server:", error);
  process.exit(1);
});
