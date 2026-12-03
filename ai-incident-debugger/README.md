# AI Incident Debugger

Investigate simulated service outages in a browser dashboard. Each investigation collects logs, error rates, deployment details, and service health. A Cloudflare Workflow pauses for a human decision, then saves the final report in a SQLite-backed Durable Object.

## Run locally

From the `ai-incident-debugger` directory, using Node.js 22 or newer:

```powershell
npm.cmd ci
npm.cmd run dev
```

Open [http://127.0.0.1:8787](http://127.0.0.1:8787) and keep the terminal running. Run the install command only on a fresh checkout. Use `npm` in shells that do not need the Windows `.cmd` suffix.

The default local mode uses three sample scenarios and deterministic diagnoses. It runs the workflow, the approval gate, and report storage locally without a Cloudflare login.

## Walk your teacher through a demo

1. Select **Checkout failures**. Point to the 34% sample error rate and read the prefilled incident description.
2. Click **Run investigation**. At **Needs approval**, point out the timeout errors and 100 active connections in the evidence. Explain why the checkout database connection pool is the likely cause.
3. Click **Approve simulation**. The workflow applies the simulated pool-size change and records the outcome. Open **Incident history**, expand the report, and refresh to show it is saved.
4. To show the other outcome, repeat with **Payment regression** and choose **Reject remediation**. The report records the rejection and the workflow skips the simulated rollback.

You can also open **Assistant** and select a service to get a summary of its simulated evidence.

## Workers AI mode

For a live model demo, authenticate with Wrangler and run `npm run dev:ai` in place of `npm run dev`. Workers AI uses your Cloudflare account. The incident datasets and remediation actions are simulated in both modes.

## Project layout

- `public/` contains the frontend in HTML, CSS, and JavaScript.
- `src/server.ts` serves the frontend and handles dashboard requests and SQLite-backed state.
- `src/workflow.ts` orchestrates evidence, diagnosis, approval, and reporting.
- `src/data/` contains the three incident datasets and simulated remediation.
- `src/analysis.ts` summarizes evidence and provides the deterministic demo plans.

Run `npm run typecheck` and `npm test` to check the project.
