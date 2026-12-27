import dotenv from "dotenv";

dotenv.config({
  path: "../../packages/agent/.env"
});

import {
  createReport,
  writeReports
} from "./report.js";
import {
  evaluateAgentDeterministic,
  evaluateAgentLive
} from "./scenarios/agent.js";
import {
  evaluateMcpDeterministic,
  evaluateMcpLive
} from "./scenarios/mcp.js";
import {
  evaluateSafetyDeterministic,
  evaluateSafetyLive
} from "./scenarios/safety.js";
import {
  evaluateE2eDeterministic,
  evaluateE2eLive
} from "./scenarios/e2e.js";
import {
  evaluatePerformanceLive
} from "./performance.js";
import type {
  EvaluationReport,
  TestResult
} from "./types.js";

const suite =
  process.argv.find(
    (arg) => arg.startsWith("--suite=")
  )?.split("=")[1] ??
  process.argv[
    process.argv.indexOf("--suite") + 1
  ] ??
  "full";
const outputDirectory =
  process.env.EVALUATION_REPORT_DIR ??
  "../../packages/evaluation/reports";
const liveConfigured =
  Boolean(process.env.GEMINI_API_KEY) &&
  Boolean(process.env.MCP_SERVER_URL);
const apiConfigured = true;

async function run() {
  let results: TestResult[] = [];
  let performance:
    EvaluationReport["performance"] = {};
  const limitations: string[] = [];

  if (
    suite === "unit" ||
    suite === "full"
  ) {
    results.push(
      ...await evaluateAgentDeterministic(),
      ...await evaluateMcpDeterministic(),
      ...await evaluateSafetyDeterministic(),
      ...await evaluateE2eDeterministic()
    );
  }

  if (
    suite === "agent" ||
    suite === "full"
  ) {
    if (suite !== "full") {
      results.push(
        ...await evaluateAgentDeterministic()
      );
    }

    results.push(
      ...await evaluateAgentLive(liveConfigured)
    );
  }

  if (
    suite === "mcp" ||
    suite === "full"
  ) {
    if (suite !== "full") {
      results.push(
        ...await evaluateMcpDeterministic()
      );
    }

    results.push(
      ...await evaluateMcpLive(
        Boolean(process.env.MCP_SERVER_URL)
      )
    );
  }

  if (
    suite === "safety" ||
    suite === "full"
  ) {
    if (suite !== "full") {
      results.push(
        ...await evaluateSafetyDeterministic()
      );
    }

    results.push(
      ...await evaluateSafetyLive(apiConfigured)
    );
  }

  if (
    suite === "e2e" ||
    suite === "full"
  ) {
    if (suite !== "full") {
      results.push(
        ...await evaluateE2eDeterministic()
      );
    }

    results.push(
      ...await evaluateE2eLive(liveConfigured)
    );
  }

  if (
    suite === "performance" ||
    suite === "full"
  ) {
    if (liveConfigured) {
      performance =
        await evaluatePerformanceLive(true);
    } else {
      limitations.push(
        "Live performance measurements require Gemini API and MCP configuration."
      );
    }
  }

  if (
    !liveConfigured &&
    (suite === "agent" ||
      suite === "e2e" ||
      suite === "full")
  ) {
    limitations.push(
      "Live Gemini evaluation was skipped because credentials or MCP configuration were unavailable."
    );
  }

  const report = createReport(
    results,
    performance,
    limitations
  );

  await writeReports(
    report,
    outputDirectory
  );

  console.log(
    `Evaluation complete: ${report.summary.passed}/${report.summary.total} passed, ${report.summary.failed} failed, ${report.summary.skipped} skipped.`
  );

  if (report.summary.failed > 0) {
    process.exitCode = 1;
  }
}

run().catch((error) => {
  console.error(
    error instanceof Error
      ? error.message
      : "Evaluation failed"
  );
  process.exit(1);
});
