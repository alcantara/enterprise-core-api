export class MetricsService {
  private readonly requests = new Map<string, { count: number; sumSeconds: number }>();

  record(input: { method: string; route: string; status: number; durationMs: number }): void {
    const key = `${input.method} ${input.route} ${input.status}`;
    const prev = this.requests.get(key);
    const seconds = input.durationMs / 1000;
    this.requests.set(key, {
      count: (prev?.count ?? 0) + 1,
      sumSeconds: (prev?.sumSeconds ?? 0) + seconds,
    });
  }

  renderPrometheus(): string {
    const lines: string[] = [
      "# HELP http_requests_total Total HTTP requests by method, route and status",
      "# TYPE http_requests_total counter",
    ];
    for (const [key, v] of [...this.requests.entries()].sort()) {
      const [method, route, status] = key.split(" ");
      lines.push(
        `http_requests_total{method="${method}",route="${route}",status="${status}"} ${v.count}`,
      );
    }
    lines.push("# HELP http_request_duration_seconds_sum Sum of HTTP request durations in seconds");
    lines.push("# TYPE http_request_duration_seconds_sum counter");
    for (const [key, v] of [...this.requests.entries()].sort()) {
      const [method, route, status] = key.split(" ");
      lines.push(
        `http_request_duration_seconds_sum{method="${method}",route="${route}",status="${status}"} ${v.sumSeconds}`,
      );
    }
    lines.push(
      "# HELP http_request_duration_seconds_count HTTP request count by method, route and status",
    );
    lines.push("# TYPE http_request_duration_seconds_count counter");
    for (const [key, v] of [...this.requests.entries()].sort()) {
      const [method, route, status] = key.split(" ");
      lines.push(
        `http_request_duration_seconds_count{method="${method}",route="${route}",status="${status}"} ${v.count}`,
      );
    }
    return lines.join("\n") + "\n";
  }
}
