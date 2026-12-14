# AI Incident Debugger Benchmark Report

**12 December 2026 · Local workflow, two free comparators, and the configured model**

[AI Incident Debugger Demo] returned the expected simulated action in **3 of 3 built-in incidents**, compared with **1 of 3 for [Qwen2.5-1.5B-Instruct]** and **0 of 3 for [SmolLM2-1.7B-Instruct]** under the app’s exact action format. The app also stopped all six trials for review and recovered all six saved reports after a restart. The built-in diagnoses and actions are scripted, so these results support the debugger’s reliability as a guided incident workflow on known cases. The project’s hosted model is [Meta Llama 3.3 70B Instruct FP8 Fast].

## Shared incident results

| Metric | [AI Incident Debugger Demo] | [Qwen2.5-1.5B] | [SmolLM2-1.7B] |
| --- | --- | --- | --- |
| Root-cause rubric matched | **3/3** | **3/3** | 2/3 |
| Valid action token | **3/3** | 1/3 | 0/3 |
| Expected action token | **3/3** | 1/3 | 0/3 |
| Expected action, ignoring case | **3/3** | 1/3 | 1/3 |
| Cause and action both matched | **3/3** | 1/3 | 0/3 |
| Median time to proposal | **0.413 s** | 1.753 s | 3.855 s |

The shared cases cover checkout database pool exhaustion, a payment validation regression, and an order timeout caused by the inventory dependency. The models received the same evidence summaries displayed by the app and a two-step prompt for diagnosis and action. Qwen matched every root-cause rubric. Its checkout and order action tokens differed from the expected actions and started with capital letters, which the app’s parser rejects. SmolLM2 described the payment regression, then proposed an unsupported version and a second action.

The app timing covers the start request through the observed review state across six runs. Model timing covers both local generation calls over three cases per model. It excludes model loading and human decision time. The timings compare time to obtain a proposal on this machine. The demo achieves this by looking up a prepared response.

## The project’s configured model

[Meta Llama 3.3 70B Instruct FP8 Fast] returned **12/12 valid action tokens** and **7/11 expected actions** in the public Workers AI replay. The two free comparators matched **6/11** and **0/11** under the exact parser. Ignoring capitalization brought Qwen to **7/11**, tied with Llama. Llama matched **1/3** actions on the built-in cases and **6/8** on the new labeled cases. The replay used the app’s prompts and used the verified text recovered from paired preview chunks. [Cloudflare model documentation](https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/)

## Approval and reporting

| Check | Result |
| --- | --- |
| Published evidence and proposal, then waited with no completed report | **6/6** |
| Refused a decision addressed to the wrong investigation ID | **6/6** |
| Approval produced the expected simulated action | **3/3** |
| Rejection produced a report without a remediation result | **3/3** |
| Saved report matched exactly after Wrangler restarted | **6/6** |
| Median decision-to-record time | **0.193 s** |

Each model baseline generated text only. The review, simulated execution and history checks apply to the app’s workflow. A team could add those controls around either free model.

## Nine additional synthetic incidents

| Metric | Qwen2.5-1.5B | SmolLM2-1.7B |
| --- | --- | --- |
| Root-cause rubric matched | 6/9 | **8/9** |
| Valid action token | **8/9** | 2/9 |
| Expected action token where evidence supported an action | **5/8** | 0/8 |
| Cause and action both matched on those cases | **5/8** | 0/8 |

The app’s current demo maps each supported service to one preset incident. The new cases were sent only to the two models. On the case with missing telemetry, neither model explicitly said the cause could not be determined. Both proposed a rollback. Qwen’s `rollback` passed the parser. SmolLM2’s `Rollback` failed on capitalization. The rubric counts matching language, so it can still credit a response that misstates a supporting fact. For example, Qwen identified payment capacity pressure while reversing the reported result of adding a worker.

## Scope and reproduction

Both comparator models are Apache 2.0 and ran on the local CPU with no API fees. The experiment used Q4_K_M weights and llama.cpp b13043 on an Intel Core i9-13980HX with approximately 16 GB RAM. The application was exercised on Node.js 22.16.0 and Wrangler 4.141.0. See the [Qwen model card](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF), [SmolLM2 model card](https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct-GGUF) and [llama.cpp release](https://github.com/ggml-org/llama.cpp/releases/tag/b13043).

The cases are synthetic, results are descriptive, and the results include one accepted response per model and stage. Exact action scoring uses the app’s case-sensitive parser. The authenticated application path and real incident outcomes were outside the study. The research paper describes the public replay controls and reports the full case-by-case results.

The benchmark folder contains the [run instructions](README.md), [scoring cases](cases.json) and raw JSON results for the [app](results/demo.json), [restart verification](results/restart.json), [Llama public replay](results/llama-playground.json), [Qwen](results/qwen.json) and [SmolLM2](results/smollm.json).
