export interface HealthChecker {
  readonly name: string;

  check(): Promise<void>;
}

export type HealthCheckResult = Readonly<{
  name: string;
  status: "up" | "down";
  error?: string;
}>;

export type ReadinessReport = Readonly<{
  ready: boolean;
  checks: readonly HealthCheckResult[];
}>;
