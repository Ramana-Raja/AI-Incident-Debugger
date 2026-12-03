import { tool } from "ai";
import { z } from "zod";
import {
  searchLogs as searchLogsData,
  getMetrics as getMetricsData,
  getRecentDeployments,
  getServiceStatus,
  simulateRemediation as simulateRemediationData,
} from "../data/incidents";

// `tool()` (from the Vercel AI SDK) bundles three things the LLM needs:
// - `description`: tells the model when to reach for this tool
// - `parameters`: a zod schema — the model's arguments get validated
//   against this before your code ever runs, so malformed/hallucinated
//   input is rejected automatically
// - `execute`: your actual function, called with the validated args

export const searchLogs = tool({
  description: "Search recent logs for a service, optionally filtered by severity or a text match.",
  parameters: z.object({
    service: z.string().describe("Service name, e.g. 'checkout-service'"),
    timeRange: z.enum(["1h", "6h", "24h"]).describe("How far back to search"),
    severity: z.enum(["error", "warn", "info"]).optional(),
    filter: z.string().optional().describe("Substring to match in the log message"),
  }),
  execute: async ({ service, severity, filter }) => {
    return searchLogsData(service, { severity, filter });
  },
});

export const getMetrics = tool({
  description: "Get a time series for one metric on one service.",
  parameters: z.object({
    service: z.string(),
    metric: z.enum([
      "error_rate",
      "latency_p99",
      "cpu_usage",
      "memory_usage",
      "connection_pool",
      "request_rate",
    ]),
    timeRange: z.enum(["1h", "6h", "24h"]),
  }),
  execute: async ({ service, metric }) => {
    return getMetricsData(service, metric);
  },
});

export const getRecentDeploymentsTool = tool({
  description: "List recent deployments for a service, most recent first.",
  parameters: z.object({
    service: z.string(),
  }),
  execute: async ({ service }) => {
    return getRecentDeployments(service);
  },
});

export const getServiceStatusTool = tool({
  description: "Get the current health status of a service.",
  parameters: z.object({
    service: z.string(),
  }),
  execute: async ({ service }) => {
    return getServiceStatus(service);
  },
});

// IMPORTANT: `action` is a closed enum, not a free-text string — the
// model cannot invent an arbitrary command here. This is what keeps
// "remediation" safe: it can only ever be one of these five things,
// and it only ever touches the in-memory simulated data.
export const simulateRemediationTool = tool({
  description: "Apply a safe, simulated remediation action to a service. Does not touch real infrastructure.",
  parameters: z.object({
    service: z.string(),
    action: z.enum(["rollback", "restart", "scale_up", "flush_connections", "increase_pool_size"]),
  }),
  execute: async ({ service, action }) => {
    return simulateRemediationData(service, action);
  },
});

export const incidentTools = {
  searchLogs,
  getMetrics,
  getRecentDeployments: getRecentDeploymentsTool,
  getServiceStatus: getServiceStatusTool,
  simulateRemediation: simulateRemediationTool,
};
