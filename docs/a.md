# AI Incident Debugger workflow

[Flow diagram image (PNG)](flow-diagram.png)

```mermaid
flowchart TD
    Start["Select a scenario and click Run investigation"] --> Validate["Durable Object validates the request with Zod"]
    Validate --> Launch["Start a Cloudflare Workflow"]
    Launch --> Collect["Collect error logs, error rates, recent deployments, and service status"]
    Collect --> Summarize["Summarize evidence"]
    Summarize --> Mode{"Which mode is running?"}
    Mode -->|Local demo| Demo["Load the scenario diagnosis and proposed remediation"]
    Mode -->|Workers AI| AI["Generate a diagnosis and validate the proposed action"]
    Demo --> Review{"Show the evidence and plan, then wait for a decision"}
    AI --> Review
    Review -->|Approve| Apply["Apply the simulated fix and capture its outcome"]
    Review -->|Reject| Skip["Record the rejection and skip the fix"]
    Review -->|24 hours without a decision| Failed["Workflow times out"]
    Apply --> Report["Generate an incident report"]
    Skip --> Report
    Report --> Storage[("Save the report in the Durable Object's SQLite storage")]
    Storage --> History["Open the report in Incident history"]
```

The dashboard polls the Durable Object for progress. When you approve or reject, the Durable Object sends a decision event that resumes the workflow.

**Classroom example.** Run **Checkout failures** and point to the database connection timeouts and 34% sample error rate. Approve the proposed pool-size increase, then open **Incident history** to show the saved outcome.

[Investigation workflow source](../ai-incident-debugger/src/workflow.ts) · [Decision and storage source](../ai-incident-debugger/src/server.ts)
