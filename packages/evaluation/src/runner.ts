import type {
  EvaluationReport,
  TestResult
} from "./types.js";

export async function runScenario(
  scenario: () => Promise<TestResult>
): Promise<TestResult> {
  const startedAt = performance.now();

  try {
    const result = await scenario();

    return {
      ...result,
      durationMs:
        result.durationMs ||
        performance.now() - startedAt
    };
  } catch (error) {
    return {
      id: "unexpected-error",
      suite: "unknown",
      name: "Unexpected evaluation error",
      mode: "deterministic",
      status: "failed",
      durationMs:
        performance.now() - startedAt,
      description:
        error instanceof Error
          ? error.message
          : "Unexpected evaluation error"
    };
  }
}

export function summarizeResults(
  results: TestResult[]
): EvaluationReport["summary"] {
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

  return {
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
  };
}

export function summarizeSuites(
  results: TestResult[]
): EvaluationReport["suites"] {
  const names = [
    ...new Set(
      results.map((result) => result.suite)
    )
  ];

  return names.map((name) => {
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
}
