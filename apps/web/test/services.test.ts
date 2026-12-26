import assert from "node:assert/strict";
import test from "node:test";

import { api } from "../src/services/api";
import {
  streamAgentMessage
} from "../src/services/agent";

test("API client forwards authentication and filters", async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = "";
  let requestedHeaders:
    | Record<string, string>
    | undefined;

  globalThis.fetch = async (
    input,
    init
  ) => {
    requestedUrl = String(input);
    requestedHeaders =
      init?.headers as
        | Record<string, string>
        | undefined;

    return new Response(
      JSON.stringify({
        success: true,
        data: []
      }),
      {
        status: 200,
        headers: {
          "content-type": "application/json"
        }
      }
    );
  };

  try {
    await api.searchRestaurants(
      "test-token",
      {
        city: "Chennai",
        maxPrice: 300
      }
    );

    assert.match(
      requestedUrl,
      /city=Chennai/
    );
    assert.match(
      requestedUrl,
      /maxPrice=300/
    );
    assert.equal(
      requestedHeaders?.authorization,
      "Bearer test-token"
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("agent streaming parses SSE text events", async () => {
  const originalFetch = globalThis.fetch;
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(
        new TextEncoder().encode(
          'data: {"type":"text","text":"Hello"}\n\n'
        )
      );
      controller.close();
    }
  });

  globalThis.fetch = async () =>
    new Response(stream, {
      status: 200,
      headers: {
        "content-type": "text/event-stream"
      }
    });

  const events: Array<{
    type: string;
    text?: string;
  }> = [];

  try {
    await streamAgentMessage(
      "test-token",
      "Find food",
      (event) =>
        events.push(event as {
          type: string;
          text?: string;
        })
    );

    assert.deepEqual(events, [
      {
        type: "text",
        text: "Hello"
      }
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
