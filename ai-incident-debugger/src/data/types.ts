// Every simulated "production system" returns data shaped like these
// interfaces. An interface in TypeScript is just a named shape for an
// object — it doesn't exist at runtime, it only exists to let the
// compiler check you're passing the right fields around.

export interface LogEntry {
  timestamp: string; // ISO 8601
  service: string;
  severity: "error" | "warn" | "info";
  message: string;
}

export interface MetricDataPoint {
  timestamp: string;
  metric:
    | "error_rate"
    | "latency_p99"
    | "cpu_usage"
    | "memory_usage"
    | "connection_pool"
    | "request_rate";
  value: number;
}

export interface Deployment {
  id: string;
  service: string;
  version: string;
  deployedAt: string;
  deployedBy: string;
  status: "healthy" | "degraded" | "rolled_back";
}

export interface ServiceStatus {
  service: string;
  status: "healthy" | "degraded" | "down";
  uptime: string;
  activeConnections: number;
  lastRestart: string;
}

// The full bundle for one simulated incident scenario.
export interface IncidentData {
  service: string;
  logs: LogEntry[];
  metrics: MetricDataPoint[];
  deployments: Deployment[];
  serviceStatus: ServiceStatus;
}
