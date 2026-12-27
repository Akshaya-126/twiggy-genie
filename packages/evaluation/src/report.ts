import fs from "node:fs/promises";
import path from "node:path";

import type {
  EvaluationReport,
  TestResult
} from "./types.js";

function percentage(value: number): string {
  return `${(value * 100).toFixed(2)}%`;
}

function formatLatency(
  metrics:
    | EvaluationReport["performance"]["agentResponse"]
    | undefined
): string {
  if (!metrics) return "Not measured";

  const summary = [
    `${metrics.samples} sample(s)`,
    `avg ${metrics.averageMs.toFixed(2)} ms`,
    `P50 ${metrics.medianMs.toFixed(2)} ms`,
    `P95 ${metrics.p95Ms.toFixed(2)} ms`,
    `success ${percentage(metrics.successRate)}`
  ].join(", ");

  if (metrics.errors && metrics.errors.length > 0) {
    return `${summary} (errors: ${metrics.errors.join("; ")})`;
  }

  return summary;
}

export function createReport(
  results: TestResult[],
  performance: EvaluationReport["performance"],
  knownLimitations: string[]
): EvaluationReport {
  const passed = results.filter(
    (result) => result.status === "passed"
  ).length;
  const failed = results.filter(
    (result) => result.status === "failed"
  ).length;
  const skipped = results.filter(
    (result) => result.status === "skipped"
  ).length;
  const total = results.length;
  const suites = [
    ...new Set(
      results.map((result) => result.suite)
    )
  ].map((name) => {
    const suiteResults = results.filter(
      (result) => result.suite === name
    );

    return {
      name,
      total: suiteResults.length,
      passed: suiteResults.filter(
        (result) => result.status === "passed"
      ).length,
      failed: suiteResults.filter(
        (result) => result.status === "failed"
      ).length,
      skipped: suiteResults.filter(
        (result) => result.status === "skipped"
      ).length
    };
  });

  const agentResults = results.filter(
    (result) => result.suite === "agent"
  );
  const metric = (
    key:
      | "correctToolSelection"
      | "argumentValidity"
      | "taskCompletion"
      | "unnecessaryToolInvocation"
      | "agentError"
  ) => {
    const values = agentResults
      .map((result) => result.metrics?.[key])
      .filter(
        (value): value is number =>
          typeof value === "number"
      );

    if (values.length === 0) return 0;

    return Number(
      (
        values.reduce(
          (sum, value) => sum + value,
          0
        ) / values.length
      ).toFixed(4)
    );
  };

  return {
    evaluationDate:
      new Date().toISOString(),
    environment: {
      nodeVersion: process.version,
      platform:
        `${process.platform}/${process.arch}`,
      liveGeminiConfigured:
        Boolean(process.env.GEMINI_API_KEY),
      liveMcpConfigured:
        Boolean(process.env.MCP_SERVER_URL),
      liveApiConfigured:
        Boolean(
          process.env.COMMERCE_API_URL ??
            "http://localhost:4000"
        )
    },
    summary: {
      total,
      passed,
      failed,
      skipped,
      passPercentage:
        total === 0
          ? 0
          : Number(
              ((passed / total) * 100).toFixed(2)
            )
    },
    suites,
    metrics: {
      correctToolSelectionRate:
        metric("correctToolSelection"),
      toolArgumentValidityRate:
        metric("argumentValidity"),
      taskCompletionRate:
        metric("taskCompletion"),
      unnecessaryToolInvocationRate:
        metric("unnecessaryToolInvocation"),
      agentErrorRate:
        metric("agentError")
    },
    results,
    performance,
    knownLimitations
  };
}

function markdownReport(
  report: EvaluationReport
): string {
  const failed = report.results.filter(
    (result) => result.status === "failed"
  );
  const skipped = report.results.filter(
    (result) => result.status === "skipped"
  );

  const resultRows = report.results
    .map(
      (result) =>
        `| ${result.suite} | ${result.name} | ${result.mode} | ${result.status} | ${result.durationMs.toFixed(2)} ms |`
    )
    .join("\n");

  const failedRows =
    failed.length === 0
      ? "| None |"
      : failed
          .map(
            (result) =>
              `| ${result.name} | ${result.description ?? "Failed"} |`
          )
          .join("\n");

  const skippedRows =
    skipped.length === 0
      ? "| None |"
      : skipped
          .map(
            (result) =>
              `| ${result.name} | ${result.reason ?? "Skipped"} |`
          )
          .join("\n");

  return [
    "# Twiggy Genie Evaluation Report",
    "",
    `Evaluation date: ${report.evaluationDate}`,
    "",
    "## Environment",
    "",
    `- Node: ${report.environment.nodeVersion}`,
    `- Platform: ${report.environment.platform}`,
    `- Live Gemini configured: ${report.environment.liveGeminiConfigured}`,
    `- Live MCP configured: ${report.environment.liveMcpConfigured}`,
    `- Live API configured: ${report.environment.liveApiConfigured}`,
    "",
    "## Summary",
    "",
    `- Total: ${report.summary.total}`,
    `- Passed: ${report.summary.passed}`,
    `- Failed: ${report.summary.failed}`,
    `- Skipped: ${report.summary.skipped}`,
    `- Pass percentage: ${report.summary.passPercentage}%`,
    "",
    "## Agent Metrics",
    "",
    `- Correct tool selection: ${percentage(report.metrics.correctToolSelectionRate)}`,
    `- Tool argument validity: ${percentage(report.metrics.toolArgumentValidityRate)}`,
    `- Task completion: ${percentage(report.metrics.taskCompletionRate)}`,
    `- Unnecessary tool invocation: ${percentage(report.metrics.unnecessaryToolInvocationRate)}`,
    `- Agent error rate: ${percentage(report.metrics.agentErrorRate)}`,
    "",
    "## Performance",
    "",
    `- Agent response: ${formatLatency(report.performance.agentResponse)}`,
    `- Agent first event: ${formatLatency(report.performance.agentFirstEvent)}`,
    `- MCP tool: ${formatLatency(report.performance.mcpTool)}`,
    `- Commerce API: ${formatLatency(report.performance.commerceApi)}`,
    `- End-to-end: ${formatLatency(report.performance.endToEnd)}`,
    "",
    "## Results",
    "",
    "| Suite | Test | Mode | Status | Duration |",
    "|---|---|---|---|---|",
    resultRows,
    "",
    "## Failed tests",
    "",
    "| Test | Description |",
    "|---|---|",
    failedRows,
    "",
    "## Skipped tests",
    "",
    "| Test | Reason |",
    "|---|---|",
    skippedRows,
    "",
    "## Known limitations",
    "",
    ...report.knownLimitations.map(
      (item) => `- ${item}`
    ),
    ""
  ].join("\n");
}

export async function writeReports(
  report: EvaluationReport,
  outputDirectory: string
) {
  await fs.mkdir(outputDirectory, {
    recursive: true
  });

  await Promise.all([
    fs.writeFile(
      path.join(
        outputDirectory,
        "evaluation-report.json"
      ),
      JSON.stringify(report, null, 2),
      "utf8"
    ),
    fs.writeFile(
      path.join(
        outputDirectory,
        "evaluation-report.md"
      ),
      markdownReport(report),
      "utf8"
    )
  ]);
}
