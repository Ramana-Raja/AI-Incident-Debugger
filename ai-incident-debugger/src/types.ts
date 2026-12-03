export interface IncidentRecord {
  id: string;
  service: string;
  description: string;
  diagnosis: string;
  evidence: string[];
  remediation: string;
  decision: "approved" | "rejected" | "pending";
  remediationResult?: string;
  timestamp: string;
}

export interface CurrentInvestigation {
  instanceId: string;
  service: string;
  description: string;
  status: "collecting" | "diagnosing" | "review" | "finishing" | "failed";
  startedAt: string;
  diagnosis?: string;
  evidence?: string[];
  remediation?: string;
}

// This is the shape of data persisted in the Durable Object's SQLite
// storage. It survives across requests and Worker restarts — this is
// your "memory" requirement.
export interface AgentState {
  incidents: IncidentRecord[]; // bounded to last 50, see server.ts
  currentInvestigation: CurrentInvestigation | null;
  messages?: ChatMessage[];
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface InvestigationParams {
  service: string;
  description: string;
  agentId: string;
}
