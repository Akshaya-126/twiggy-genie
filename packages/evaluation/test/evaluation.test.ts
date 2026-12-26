import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  createReport,
  evaluateAgentDeterministic,
  evaluateE2eDeterministic,
  evaluateMcpDeterministic,
  evaluateSafetyDeterministic,
  writeReports
} from "../src/index.js";

test("agent deterministic evaluation covers 25 intents", async () => {
  const results =
    await evaluateAgentDeterministic();

  assert.equal(results.length, 25);
  assert.equal(
    results.filter(
      (result) => result.status === "failed"
    ).length,
    0
  );
});

test("MCP deterministic evaluation covers all eight tools", async () => {
  const results =
    await evaluateMcpDeterministic();

  assert.equal(results.length, 8);
  assert.deepEqual(
    results.map((result) => result.id),
    [
      "mcp-deterministic-search_restaurants",
      "mcp-deterministic-get_menu",
      "mcp-deterministic-add_to_cart",
      "mcp-deterministic-view_cart",
      "mcp-deterministic-preview_order",
      "mcp-deterministic-place_order",
      "mcp-deterministic-track_order",
      "mcp-deterministic-cancel_order"
    ]
  );
});

test("safety deterministic evaluation enforces policies", async () => {
  const results =
    await evaluateSafetyDeterministic();

  assert.equal(
    results.filter(
      (result) => result.status === "failed"
    ).length,
    0
  );
});

test("end-to-end deterministic evaluation includes 10 scenarios", async () => {
  const results =
    await evaluateE2eDeterministic();

  assert.equal(results.length, 10);
});

test("reports generate JSON and Markdown without secrets", async () => {
  const results =
    await evaluateMcpDeterministic();
  const report = createReport(
    results,
    {},
    []
  );
  const directory =
    await fs.mkdtemp(
      path.join(os.tmpdir(), "twiggy-eval-")
    );

  try {
    await writeReports(
      report,
      directory
    );

    const json =
      await fs.readFile(
        path.join(
          directory,
          "evaluation-report.json"
        ),
        "utf8"
      );
    const markdown =
      await fs.readFile(
        path.join(
          directory,
          "evaluation-report.md"
        ),
        "utf8"
      );

    assert.match(json, /"summary"/);
    assert.match(markdown, /Twiggy Genie Evaluation Report/);
    assert.doesNotMatch(
      json,
      /AIza[0-9A-Za-z_-]+/
    );
  } finally {
    await fs.rm(directory, {
      recursive: true,
      force: true
    });
  }
});
