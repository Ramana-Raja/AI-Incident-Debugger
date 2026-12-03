import { getMetrics, getRecentDeployments, getServiceStatus, searchLogs, type simulateRemediation } from "./data/incidents";

export const scenarios = {
  "checkout-service": {
    title: "Checkout failures",
    description: "Checkout requests return HTTP 500 during the sale traffic spike.",
    diagnosis: "The primary database connection pool is exhausted. Requests time out waiting for a connection as checkout traffic rises.",
    action: "increase_pool_size",
    justification: "Increase the database connection pool to relieve checkout queueing in the simulation.",
  },
  "payment-service": {
    title: "Payment regression",
    description: "Card validation started failing after the latest payment deployment.",
    diagnosis: "The v1.8.2 rollout introduced a card validation regression. PaymentValidator now throws repeated null pointer errors.",
    action: "rollback",
    justification: "Roll back v1.8.2 to the previous healthy release in the simulation.",
  },
  "order-service": {
    title: "Order timeouts",
    description: "Order creation stalls while checking inventory availability.",
    diagnosis: "Slow responses from inventory-service are causing stock checks to time out and backing up order creation.",
    action: "scale_up",
    justification: "Scale simulated order workers to ease queueing while the inventory dependency recovers.",
  },
} as const satisfies Record<string, {
  title: string;
  description: string;
  diagnosis: string;
  action: Parameters<typeof simulateRemediation>[1];
  justification: string;
}>;

export type Service = keyof typeof scenarios;
export const services = ["checkout-service", "payment-service", "order-service"] as const;
export const model = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

export function workspaceScenarios() {
  return services.map((service) => ({
    service,
    title: scenarios[service].title,
    description: scenarios[service].description,
    errorRates: getMetrics(service, "error_rate").map(({ value }) => value),
  }));
}

export function summarizeEvidence(
  logs: ReturnType<typeof searchLogs>,
  metrics: ReturnType<typeof getMetrics>,
  deployments: ReturnType<typeof getRecentDeployments>,
  status: ReturnType<typeof getServiceStatus>,
) {
  const evidence: string[] = [];
  const latestError = metrics[0];
  const earlierError = metrics[metrics.length - 1];
  if (logs.length) evidence.push(`${logs.length} error logs. Latest: ${logs[0].message}`);
  if (latestError) {
    const format = (value: number) => `${Math.round(value * 100)}%`;
    const previous = metrics.length > 1 ? ` (previously ${format(earlierError.value)})` : "";
    evidence.push(`Error rate reached ${format(latestError.value)}${previous}.`);
  }
  if (deployments[0]) evidence.push(`Latest deployment: ${deployments[0].version} (${deployments[0].status}).`);
  if (status) evidence.push(`Service status: ${status.status} with ${status.activeConnections} active connections.`);
  return evidence;
}

export function serviceEvidence(service: Service) {
  return summarizeEvidence(
    searchLogs(service, { severity: "error" }),
    getMetrics(service, "error_rate"),
    getRecentDeployments(service),
    getServiceStatus(service),
  );
}
