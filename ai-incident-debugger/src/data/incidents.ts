import type {
  IncidentData,
  LogEntry,
  MetricDataPoint,
  Deployment,
  ServiceStatus,
} from "./types";

// Helper: builds an ISO timestamp N minutes before "now" so the data
// always looks recent, regardless of when you run the demo.
function minutesAgo(n: number): string {
  return new Date(Date.now() - n * 60_000).toISOString();
}

// --- Scenario 1: checkout-service — DB connection pool exhaustion ---
const checkoutService: IncidentData = {
  service: "checkout-service",
  logs: [
    { timestamp: minutesAgo(2), service: "checkout-service", severity: "error", message: "Timeout acquiring connection from pool 'primary-db' after 5000ms" },
    { timestamp: minutesAgo(3), service: "checkout-service", severity: "error", message: "Timeout acquiring connection from pool 'primary-db' after 5000ms" },
    { timestamp: minutesAgo(4), service: "checkout-service", severity: "warn", message: "Connection pool 'primary-db' at 98/100 active connections" },
    { timestamp: minutesAgo(9), service: "checkout-service", severity: "warn", message: "Connection pool 'primary-db' at 81/100 active connections" },
    { timestamp: minutesAgo(15), service: "checkout-service", severity: "info", message: "Request volume increasing: 340 req/s (baseline 120 req/s)" },
    { timestamp: minutesAgo(22), service: "checkout-service", severity: "info", message: "Marketing campaign traffic spike detected from referrer 'summer-sale-email'" },
  ],
  metrics: [
    { timestamp: minutesAgo(2), metric: "connection_pool", value: 100 },
    { timestamp: minutesAgo(9), metric: "connection_pool", value: 81 },
    { timestamp: minutesAgo(20), metric: "connection_pool", value: 42 },
    { timestamp: minutesAgo(2), metric: "error_rate", value: 0.34 },
    { timestamp: minutesAgo(9), metric: "error_rate", value: 0.08 },
    { timestamp: minutesAgo(20), metric: "error_rate", value: 0.01 },
    { timestamp: minutesAgo(2), metric: "cpu_usage", value: 0.31 },
    { timestamp: minutesAgo(2), metric: "request_rate", value: 340 },
  ],
  deployments: [
    { id: "dep-cs-104", service: "checkout-service", version: "v2.4.0", deployedAt: minutesAgo(60 * 26), deployedBy: "priya", status: "healthy" },
  ],
  serviceStatus: {
    service: "checkout-service",
    status: "degraded",
    uptime: "26h 40m",
    activeConnections: 100,
    lastRestart: minutesAgo(60 * 26),
  },
};

// --- Scenario 2: payment-service — bad deployment error spike ---
const paymentService: IncidentData = {
  service: "payment-service",
  logs: [
    { timestamp: minutesAgo(4), service: "payment-service", severity: "error", message: "NullPointerException in PaymentValidator.validateCard (line 88)" },
    { timestamp: minutesAgo(5), service: "payment-service", severity: "error", message: "NullPointerException in PaymentValidator.validateCard (line 88)" },
    { timestamp: minutesAgo(6), service: "payment-service", severity: "error", message: "NullPointerException in PaymentValidator.validateCard (line 88)" },
    { timestamp: minutesAgo(12), service: "payment-service", severity: "info", message: "Deployment v1.8.2 rollout complete" },
    { timestamp: minutesAgo(40), service: "payment-service", severity: "info", message: "Deployment v1.8.2 rollout started" },
    { timestamp: minutesAgo(60 * 5), service: "payment-service", severity: "info", message: "Deployment v1.8.1 healthy, no errors" },
  ],
  metrics: [
    { timestamp: minutesAgo(4), metric: "error_rate", value: 0.61 },
    { timestamp: minutesAgo(11), metric: "error_rate", value: 0.02 },
    { timestamp: minutesAgo(60 * 5), metric: "error_rate", value: 0.01 },
    { timestamp: minutesAgo(4), metric: "latency_p99", value: 340 },
    { timestamp: minutesAgo(4), metric: "cpu_usage", value: 0.22 },
  ],
  deployments: [
    { id: "dep-ps-882", service: "payment-service", version: "v1.8.2", deployedAt: minutesAgo(12), deployedBy: "arjun", status: "degraded" },
    { id: "dep-ps-881", service: "payment-service", version: "v1.8.1", deployedAt: minutesAgo(60 * 30), deployedBy: "arjun", status: "healthy" },
  ],
  serviceStatus: {
    service: "payment-service",
    status: "degraded",
    uptime: "30h 10m",
    activeConnections: 44,
    lastRestart: minutesAgo(60 * 30),
  },
};

// --- Scenario 3: order-service — upstream timeout cascade ---
const orderService: IncidentData = {
  service: "order-service",
  logs: [
    { timestamp: minutesAgo(1), service: "order-service", severity: "error", message: "Timeout calling inventory-service.checkStock() after 8000ms" },
    { timestamp: minutesAgo(3), service: "order-service", severity: "error", message: "Timeout calling inventory-service.checkStock() after 8000ms" },
    { timestamp: minutesAgo(7), service: "order-service", severity: "warn", message: "inventory-service p99 latency 7200ms (baseline 180ms)" },
    { timestamp: minutesAgo(18), service: "order-service", severity: "info", message: "inventory-service latency trending upward" },
  ],
  metrics: [
    { timestamp: minutesAgo(1), metric: "latency_p99", value: 8100 },
    { timestamp: minutesAgo(18), metric: "latency_p99", value: 2400 },
    { timestamp: minutesAgo(30), metric: "latency_p99", value: 210 },
    { timestamp: minutesAgo(1), metric: "error_rate", value: 0.44 },
    { timestamp: minutesAgo(1), metric: "cpu_usage", value: 0.19 },
  ],
  deployments: [
    { id: "dep-os-231", service: "order-service", version: "v3.1.0", deployedAt: minutesAgo(60 * 48), deployedBy: "sofia", status: "healthy" },
  ],
  serviceStatus: {
    service: "order-service",
    status: "degraded",
    uptime: "48h 05m",
    activeConnections: 62,
    lastRestart: minutesAgo(60 * 48),
  },
};

const SCENARIOS: Record<string, IncidentData> = {
  "checkout-service": checkoutService,
  "payment-service": paymentService,
  "order-service": orderService,
};

// --- Public accessors, used by both the tools/ (agent-driven) and
// workflow.ts (durable investigation) so the data logic isn't duplicated ---

export function getIncidentData(service: string): IncidentData | null {
  return SCENARIOS[service] ?? null;
}

export function searchLogs(
  service: string,
  opts: { severity?: LogEntry["severity"]; filter?: string } = {}
): LogEntry[] {
  const data = SCENARIOS[service];
  if (!data) return [];
  return data.logs.filter((log) => {
    if (opts.severity && log.severity !== opts.severity) return false;
    if (opts.filter && !log.message.toLowerCase().includes(opts.filter.toLowerCase())) return false;
    return true;
  });
}

export function getMetrics(
  service: string,
  metric: MetricDataPoint["metric"]
): MetricDataPoint[] {
  const data = SCENARIOS[service];
  if (!data) return [];
  return data.metrics.filter((m) => m.metric === metric);
}

export function getRecentDeployments(service: string): Deployment[] {
  return SCENARIOS[service]?.deployments ?? [];
}

export function getServiceStatus(service: string): ServiceStatus | null {
  return SCENARIOS[service]?.serviceStatus ?? null;
}

// Mutates in-memory state only (module-level object above) — resets on
// next Worker cold start. That's intentional: this is a demo, never a
// real infrastructure action.
export function simulateRemediation(
  service: string,
  action: "rollback" | "restart" | "scale_up" | "flush_connections" | "increase_pool_size"
): { success: boolean; message: string; beforeState: ServiceStatus | null; afterState: ServiceStatus | null } {
  const data = SCENARIOS[service];
  if (!data) {
    return { success: false, message: `Unknown service: ${service}`, beforeState: null, afterState: null };
  }
  const beforeState = { ...data.serviceStatus };

  switch (action) {
    case "rollback":
      data.deployments[0].status = "rolled_back";
      data.serviceStatus.status = "healthy";
      break;
    case "restart":
      data.serviceStatus.lastRestart = new Date().toISOString();
      data.serviceStatus.status = "healthy";
      break;
    case "scale_up":
      data.serviceStatus.activeConnections = Math.max(0, data.serviceStatus.activeConnections - 20);
      data.serviceStatus.status = "healthy";
      break;
    case "flush_connections":
    case "increase_pool_size":
      data.serviceStatus.activeConnections = Math.floor(data.serviceStatus.activeConnections * 0.4);
      data.serviceStatus.status = "healthy";
      break;
  }

  return {
    success: true,
    message: `Applied '${action}' to ${service}. Status now '${data.serviceStatus.status}'.`,
    beforeState,
    afterState: { ...data.serviceStatus },
  };
}
