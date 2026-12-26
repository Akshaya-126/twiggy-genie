import test from "node:test";

import { connectMcpClient } from "../src/mcp/client.js";

test(
  "connects to MCP server when integration variables are set",
  {
    skip:
      !process.env.MCP_SERVER_URL ||
      !process.env.TEST_BEARER_TOKEN
  },
  async () => {
    const client = await connectMcpClient({
      url: process.env.MCP_SERVER_URL!,
      token: process.env.TEST_BEARER_TOKEN!
    });

    try {
      const tools = await client.discoverTools();

      if (tools.length !== 8) {
        throw new Error(
          "MCP server did not expose eight tools"
        );
      }
    } finally {
      await client.close();
    }
  }
);
