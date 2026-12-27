export type EvaluationMode =
  | "deterministic"
  | "mock"
  | "live";

export type EvaluationStatus =
  | "passed"
  | "failed"
  | "skipped";

export type TestResult = {
  id: string;
  suite: string;
  name: string;
  mode: EvaluationMode;
  status: EvaluationStatus;
  durationMs: number;
  description?: string;
  reason?: string;
  metrics?: Record<string, number>;
};

export type LatencyMetrics = {
  samples: number;
  averageMs: number;
  medianMs: number;
  p95Ms: number;
  successRate: number;
  failureCount: number;
  errors?: string[];
};

export type PerformanceReport = {
  agentResponse?: LatencyMetrics;
  agentFirstEvent?: LatencyMetrics;
  mcpTool?: LatencyMetrics;
  commerceApi?: LatencyMetrics;
  endToEnd?: LatencyMetrics;
};

export type EvaluationReport = {
  evaluationDate: string;
  environment: {
    nodeVersion: string;
    platform: string;
    liveGeminiConfigured: boolean;
    liveMcpConfigured: boolean;
    liveApiConfigured: boolean;
  };
  summary: {
    total: number;
    passed: number;
    failed: number;
    skipped: number;
    passPercentage: number;
  };
  suites: Array<{
    name: string;
    total: number;
    passed: number;
    failed: number;
    skipped: number;
  }>;
  metrics: {
    correctToolSelectionRate: number;
    toolArgumentValidityRate: number;
    taskCompletionRate: number;
    unnecessaryToolInvocationRate: number;
    agentErrorRate: number;
  };
  results: TestResult[];
  performance: PerformanceReport;
  knownLimitations: string[];
};
