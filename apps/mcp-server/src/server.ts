
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 4001;

app.use(cors());
app.use(express.json());

function createMcpServer() {
  const server = new McpServer({
    name: "twiggy-genie",
    version: "1.0.0",
  });

  server.registerTool(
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

  return server;
}

app.get("/health", (_req, res) => {
  res.json({
    status: "healthy",
    service: "twiggy-genie-mcp-server",
  });
});

// Stateless Streamable HTTP: create a fresh server
// and transport for every incoming POST request.
app.post("/mcp", async (req, res) => {
  const mcpServer = createMcpServer();

  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });

  try {
    await mcpServer.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error("MCP request error:", error);

    if (!res.headersSent) {
      res.status(500).json({
        error: "Internal MCP server error",
      });
    }
  }
});

app.listen(PORT, () => {
  console.log(`Twiggy MCP server running at http://localhost:${PORT}`);
  console.log(`MCP endpoint: http://localhost:${PORT}/mcp`);
  console.log(`Health endpoint: http://localhost:${PORT}/health`);
});
