import type {
  HealthChecker,
  HealthCheckResult,
  ReadinessReport,
} from "@/application/interfaces/health-checker.js";

export class HealthService {
  constructor(private readonly checkers: readonly HealthChecker[]) {}

  async readiness(): Promise<ReadinessReport> {
    const checks = await Promise.all(
      this.checkers.map(async (checker): Promise<HealthCheckResult> => {
        try {
          await checker.check();
          return { name: checker.name, status: "up" };
        } catch (error) {
          // Dependency error text is for operator logs only — see controller:
          // readiness responses expose `up/down`, never infrastructure detail.
          return {
            name: checker.name,
            status: "down",
            error: error instanceof Error ? error.message : "unknown error",
          };
        }
      }),
    );
    return { ready: checks.every((check) => check.status === "up"), checks };
  }
}
