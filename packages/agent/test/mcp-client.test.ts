import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";

import { connectMcpClient } from "../src/mcp/client.js";

test("surfaces HTTP 429 rate-limit errors clearly on MCP connect", async () => {
  const server = http.createServer((_req, res) => {
    res.writeHead(429, { "content-type": "application/json" });
    res.end(
      JSON.stringify({
        error: "Too many MCP requests. Please try again later."
      })
    );
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  assert.ok(address && typeof address === "object");

  try {
    await assert.rejects(
      () =>
        connectMcpClient({
          url: `http://127.0.0.1:${address.port}/mcp`,
          token: "secret-test-token-do-not-leak"
        }),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.match(error.message, /429|rate limit/i);
        assert.doesNotMatch(
          error.message,
          /secret-test-token-do-not-leak/
        );
        return true;
      }
    );
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
});
