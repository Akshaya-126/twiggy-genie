import assert from "node:assert/strict";
import test from "node:test";

import { createGeminiClient } from "../src/gemini/client.js";

test("Gemini client initializes without making a request", () => {
  const client = createGeminiClient({
    apiKey: "test-key",
    model: "gemini-2.5-flash"
  });

  assert.equal(typeof client.stream, "function");
});
