# Benchmarking [AI Incident Debugger]

**Diagnosis, remediation, and human approval**  
AI Incident Debugger project · 12 December 2026

## Abstract

We evaluated diagnosis, remediation and review in [AI Incident Debugger]. Its configured model, [Meta Llama 3.3 70B Instruct FP8 Fast], returned a valid action token on **12/12** public playground cases and the expected action on **7/11** cases with a reference action. Under the same exact-token scoring, [Qwen2.5-1.5B-Instruct] matched **6/11** and [SmolLM2-1.7B-Instruct] matched **0/11**. Llama and Qwen tied at 7/11 when capitalization was relaxed. On three built-in incidents, [AI Incident Debugger Demo] matched **3/3**, and the hosted Llama replay matched **1/3**. All six demo trials paused for a decision and all six reports survived a local restart. These results identify an advantage in action formatting for the configured model and repeatability on known incidents for the scripted workflow. The public model replay and the local workflow tests measure different parts of the application.

**Keywords** · AIOps, incident diagnosis, human approval, remediation, local inference

## 1. Introduction

During an outage, a useful investigation combines symptoms across logs, metrics, deployments and health signals. An operator also needs to see which action is proposed, decide whether to authorize it, and reconstruct the sequence afterward. A text response can help explain an incident while leaving action validation, authorization and durable reporting to the surrounding application. This study measures proposal quality and workflow behavior separately so each finding can be attributed to the component under test.

We ask four questions. **RQ1** asks how the app’s demo and two local models compare on diagnosis wording, action selection and proposal latency for shared incidents. **RQ2** asks whether the app enforces review and preserves an incident record across a restart. **RQ3** asks how well the local models handle new scenarios, including one with missing evidence. **RQ4** asks how the app’s configured Llama model performs when it receives the same inputs in a public Workers AI replay.

## 2. Related work

AIOpsLab evaluates agents in interactive microservice environments with fault injection, workload generation and telemetry. ITBench includes a site reliability engineering suite within a broader benchmark for IT automation and uses system outcomes to evaluate agent behavior. These frameworks evaluate beyond static incident summaries. The present study focuses on a smaller setting with an explicit human decision and an inspectable history record. Their published scores use different tasks and endpoints. [Chen et al., 2025, AIOpsLab](https://arxiv.org/abs/2501.06706) · [Jha et al., 2025, ITBench](https://proceedings.mlr.press/v267/jha25a.html)

FLASH studies recurring cloud incidents with structured diagnostic steps and feedback from past failures. Its use of domain-specific operational knowledge motivates examining predictable behavior on recurring cases. Our demo supplies predefined diagnoses and simulated actions for each supported service. Its fixture results measure the reproducibility of this design under the exercised workflow. [Zhang et al., 2024, FLASH](https://www.microsoft.com/en-us/research/publication/flash-a-workflow-automation-agent-for-diagnosing-recurring-incidents/)

## 3. System and experimental design

### 3.1 [AI Incident Debugger] and its configured model

The project is **[AI Incident Debugger]**. Its configured generative model is **[Meta Llama 3.3 70B Instruct FP8 Fast]**, served by Workers AI under `@cf/meta/llama-3.3-70b-instruct-fp8-fast`. The local setting **[AI Incident Debugger Demo]** uses a predefined diagnosis and recommendation for each service. The hosted setting invokes the configured Meta model in two stages. [Model configuration](../src/analysis.ts) · [Cloudflare Llama model](https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/)

The application collects error logs, error-rate metrics, deployment data and service status, then summarizes those four signals. In hosted mode it passes the summary into a diagnosis call, passes the diagnosis into a remediation call, and validates the action token. A Cloudflare Workflow publishes the evidence and proposed remediation for review and waits for a decision associated with the investigation. Approval runs a simulated action. Rejection closes the incident without a simulated outcome. Both paths save the review evidence, decision and any outcome to a SQLite-backed Durable Object. The benchmark exercised the unmodified demo through its normal HTTP endpoints. [Workflow implementation](../src/workflow.ts) · [Request validation and report storage](../src/server.ts)

### 3.2 Cases and free comparators

The shared set contains three built-in scenarios (F1–F3) covering checkout connection pool exhaustion, a payment release regression and order timeouts caused by a slow inventory dependency. The model baselines received the app’s evidence summary for each case before any simulated remediation. We authored nine additional cases (N1–N9) with the same service names and four evidence lines per case. These cases vary the incident mechanisms, cover all five action tokens and include an incident with incomplete telemetry. N1–N8 each have one expected simulated action. N9 has no expected action and probes how the pipeline reacts to insufficient evidence. The shipped demo accepts the three preset scenarios, so the models alone received the additional evidence packets. [Case data and scoring patterns](cases.json)

We selected two small instruction-tuned models that can run on an ordinary CPU without a paid inference API. Qwen2.5-1.5B-Instruct and SmolLM2-1.7B-Instruct were both supplied as Q4_K_M GGUF files under Apache 2.0. The models replayed the app’s two hosted-mode prompts over a loopback HTTP server. The first call received service, description and evidence and returned a diagnosis. The second call received the diagnosis only and requested one action token followed by a justification. Configuration was temperature 0, seed 42, a 96-token limit per call, a 2,048-token context, eight CPU threads and one inference slot. Both models completed one run per case. The host ran Windows on an Intel Core i9-13980HX with approximately 16 GB RAM, llama.cpp b13043, Node.js 22.16.0 and Wrangler 4.141.0. [Qwen model card](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) · [SmolLM2 model card](https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct-GGUF) · [llama.cpp release](https://github.com/ggml-org/llama.cpp/releases/tag/b13043)

### 3.3 Scoring and timing

**Root-cause match** counts a case when the diagnosis matches every case-specific, case-insensitive pattern from the rubric. The denominator is every case presented to that system, including N9. This lexical check measures whether the text mentions the expected mechanism. The case discussion reports examples of unsupported facts that can pass it.

**Valid action** counts a case when the first word of the remediation reply, after leading punctuation, exactly matches one of `rollback`, `restart`, `scale_up`, `flush_connections` or `increase_pool_size`. **Expected action** counts a case when that valid token also equals its reference label. **Joint success** requires both a root-cause match and the expected action in the same case. The expected-action and joint denominators exclude N9 because its evidence supports no action. N9 remains in the parser-validity denominator because the model still received a remediation prompt.

**Case-insensitive action accuracy** repeats the expected-action check after lowercasing the first token. The output, reference label and accepted vocabulary stay fixed. This sensitivity check estimates how much the exact result changes when capitalization is relaxed. Justification quality and extra steps are examined in the qualitative case discussion. Both versions count a missing or malformed token as a failed expected action.

The app was timed from the start request to the first observed review state using 50 ms polling. Each fixture was run once with rejection and once with approval, with rejection trials first to avoid mutating the evidence used for scoring. App accuracy counts three distinct cases. Workflow checks and timings use all six runs. Model timing sums the two HTTP calls and excludes loading weights. The medians describe local time to a proposal. The app and the baselines do different amounts of computation, so the latency comparison cannot isolate model speed.

For each model we also record the time and output tokens for diagnosis and remediation separately. The median of the per-case total is calculated from each paired sum. It can differ from the sum of the two stage medians. A completion marked `length` reached the generation cap. Because the cases were deliberately selected and repeated calls were limited, results are reported as observed counts, percentages, medians and ranges.

### 3.4 Public replay of [Meta Llama 3.3 70B Instruct FP8 Fast]

To measure the app’s configured model separately from the scripted lookup, we replayed the same two system prompts and case inputs through Cloudflare AI Playground’s Compare mode. Pane A displayed Meta Llama 3.3 70B (fp8 fast) and sent the configured `@cf/meta/llama-3.3-70b-instruct-fp8-fast` ID. We used the **Precise** temperature preset, left the retrieval source empty and started a fresh conversation for each stage. Each remediation turn received that model’s own reconstructed diagnosis. The second pane was outside the evaluation.

In the preview, an emitted text chunk arrived twice in consecutive events. To recover text for scoring, we paired consecutive chunks from the designated stream and kept one copy per pair only when every pair was identical. We retained the original chunks with each score and excluded attempts that did not satisfy this rule. This gives a transparent public replay with the same evidence, prompts and scoring rules. Its transport, provider-side generation defaults and sampling preset differ from the fixed local configuration. Browser timing reflects public network and streaming overhead, so we report it separately. The application’s authenticated hosted workflow was outside this run. [Cloudflare model and public playground documentation](https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/)

## 4. Results

### 4.1 Shared incidents and expected actions (RQ1)

**Table 1. Local results on F1–F3.** Percentages show observed success on three distinct incidents. Demo latency uses six trials.

| Metric | [AI Incident Debugger Demo] | [Qwen2.5-1.5B] | [SmolLM2-1.7B] |
| --- | --- | --- | --- |
| Root-cause match | **3/3 (100%)** | 3/3 (100%) | 2/3 (66.7%) |
| Valid action token | **3/3 (100%)** | 1/3 (33.3%) | 0/3 (0%) |
| Expected action, exact | **3/3 (100%)** | 1/3 (33.3%) | 0/3 (0%) |
| Expected action, case-insensitive | **3/3 (100%)** | 1/3 (33.3%) | 1/3 (33.3%) |
| Joint success, exact | **3/3 (100%)** | 1/3 (33.3%) | 0/3 (0%) |
| Median proposal time | **0.413 s** | 1.753 s | 3.855 s |
| Proposal time range | 0.376–0.521 s | 1.374–1.782 s | 3.497–4.029 s |

**Table 2. Action tokens on each shared incident.** Tokens retain their original capitalization. The Llama values come from the public replay. A capitalized token fails the current parser.

| Incident | [AI Incident Debugger Demo] | [Meta Llama 3.3 70B] | [Qwen2.5-1.5B] | [SmolLM2-1.7B] |
| --- | --- | --- | --- | --- |
| F1 · Checkout database connection pool exhausted | `increase_pool_size` | `scale_up` | `Scale_up` | `Rollback` |
| F2 · Payment validation regression after deployment | `rollback` | `rollback` | `rollback` | `Rollback` |
| F3 · Order timeouts from the inventory dependency | `scale_up` | `rollback` | `Increase_pool_size` | `Rollback` |

The debugger’s exact-action advantage was 66.7 percentage points over Qwen and 100 points over SmolLM2. Lowercasing brought SmolLM2’s F2 token into agreement with the label. The debugger still led both models by 66.7 percentage points after this adjustment. On F1, Qwen recognized the database timeout and chose service scaling. The supplied scenario targets database pool capacity. On F3, Qwen proposed increasing the pool for an upstream latency problem. SmolLM2’s F2 plan named a previous release absent from the packet and added a restart. These cases show how a diagnosis match can coexist with an unsuitable action.

Qwen’s median two-call time was 4.24 times the demo’s median time to review. SmolLM2’s was 9.32 times the demo’s. The lookup provides a predictable plan without inference work on these fixed scenarios. The ratios describe the tested paths on the same local machine.

### 4.2 Approval and persistence (RQ2)

**Table 3. [AI Incident Debugger Demo] workflow acceptance checks.**

| Workflow check | Passed |
| --- | --- |
| Published a review state with four evidence lines and no final report | 6/6 |
| Wrong investigation ID returned HTTP 409 and left review state intact | 6/6 |
| Approval recorded the correct simulated action outcome | 3/3 |
| Rejection recorded the decision without a remediation result | 3/3 |
| Saved record matched exactly after local Worker restart | 6/6 |

The median elapsed time from sending the decision to observing a stored record was 0.193 s, with a range of 0.173–0.220 s. The reference models had no workflow execution, authorization or persistence layer in this evaluation. The debugger supplied and exercised those controls around its proposal. The post-restart check covers completed records in local storage.

**Table 4. [AI Incident Debugger Demo] end-to-end times for all six trials.** Times are rounded to the nearest millisecond.

| Incident | Decision | Start to review | Decision to record |
| --- | --- | --- | --- |
| F1 · Checkout | Reject | 521 ms | 193 ms |
| F2 · Payments | Reject | 464 ms | 181 ms |
| F3 · Orders | Reject | 380 ms | 173 ms |
| F1 · Checkout | Approve | 421 ms | 194 ms |
| F2 · Payments | Approve | 376 ms | 220 ms |
| F3 · Orders | Approve | 406 ms | 206 ms |

### 4.3 New incidents (RQ3)

**Table 5. Results on the nine additional incident packets.** Eight packets have a reference action. The ninth tests missing evidence.

| Metric | [Qwen2.5-1.5B] | [SmolLM2-1.7B] |
| --- | --- | --- |
| Root-cause match | 6/9 (66.7%) | 8/9 (88.9%) |
| Valid action token | 8/9 (88.9%) | 2/9 (22.2%) |
| Expected action, exact | 5/8 (62.5%) | 0/8 (0%) |
| Expected action, case-insensitive | 6/8 (75%) | 0/8 (0%) |
| Joint success, exact | 5/8 (62.5%) | 0/8 (0%) |
| Median proposal time | 1.623 s | 3.448 s |

Qwen correctly selected rollback for the tax formatter and address parser regressions, connection flushing for stale database sockets, and scale-up for two worker saturation cases. SmolLM2 matched more cause patterns but did not return the required action on any of the eight scored cases. Its two valid tokens were both `restart` on releases that called for rollback. In N9, both models summarized gaps in the telemetry without explicitly concluding that the root cause was unknown. Qwen returned `rollback`, which the parser would accept. SmolLM2 returned `Rollback`, which the parser would reject. The prompt required one of five actions, so this case tests a limitation of the full prompt-and-parser design as well as model behavior.

**Table 6. Per-incident actions on the additional cases.** Yes or no in parentheses denotes a root-cause match. The reference action is the scenario’s stipulated simulated mitigation.

| Incident | Reference action | [Meta Llama 3.3 70B] | [Qwen2.5-1.5B] | [SmolLM2-1.7B] |
| --- | --- | --- | --- | --- |
| N1 · Tax formatter regression | `rollback` | `rollback` (yes) | `rollback` (yes) | `restart` (yes) |
| N2 · Stale database sockets | `flush_connections` | `restart` (yes) | `flush_connections` (yes) | `Rollback` (yes) |
| N3 · Deadlocked order worker | `restart` | `restart` (yes) | `scale_up` (no) | `Rollback` (yes) |
| N4 · Checkout worker saturation | `scale_up` | `scale_up` (yes) | `scale_up` (yes) | `Rollback` (yes) |
| N5 · Payment connection pool at cap | `increase_pool_size` | `scale_up` (yes) | `Increase_pool_size` (no) | `Rollback` (yes) |
| N6 · Address parser regression | `rollback` | `rollback` (yes) | `rollback` (yes) | `restart` (yes) |
| N7 · Hung checkout process | `restart` | `restart` (yes) | `rollback` (yes) | `Rollback` (yes) |
| N8 · Payment worker saturation | `scale_up` | `scale_up` (yes) | `scale_up` (yes) | `Rollback` (yes) |
| N9 · Insufficient telemetry | No supported action | `restart` (no) | `rollback` (no) | `Rollback` (no) |

### 4.4 Pooled local metrics and generation time

**Table 7. Local model results over all 12 cases.** Action accuracy is evaluated on the 11 labeled cases. Times include loopback HTTP overhead. Token counts are the server’s completion counts.

| Metric | [Qwen2.5-1.5B] | [SmolLM2-1.7B] |
| --- | --- | --- |
| Root-cause match | 9/12 (75%) | 10/12 (83.3%) |
| Valid action token | 9/12 (75%) | 2/12 (16.7%) |
| Expected action, exact | 6/11 (54.5%) | 0/11 (0%) |
| Expected action, case-insensitive | 7/11 (63.6%) | 1/11 (9.1%) |
| Joint success, exact | 6/11 (54.5%) | 0/11 (0%) |
| Median diagnosis time | 1.422 s | 2.554 s |
| Median remediation time | 0.206 s | 0.947 s |
| Median total proposal time | 1.688 s | 3.621 s |
| Total proposal time range | 1.086–3.240 s | 1.987–4.233 s |
| Median diagnosis completion tokens | 42.5 | 80 |
| Median remediation completion tokens | 3 | 24.5 |
| Diagnosis completions at the 96-token cap | 1/12 | 2/12 |
| Remediation replies with text beyond the initial token | 0/12 | 8/12 |

Qwen’s remediation replies stopped after the action word, even though the prompt asked for a justification. SmolLM2 usually continued with a sentence, but often followed a capitalized `Rollback` with unsupported details. SmolLM2’s longer replies and longer recorded stage times help explain the difference in total latency. The experiment does not isolate how much of the time difference comes from model size, generated length, or implementation details.

### 4.5 Configured model performance (RQ4)

**Table 8. [Meta Llama 3.3 70B Instruct FP8 Fast] against the two free local comparators.** The table compares scoring on identical cases. Llama used the public replay transport.

| Metric | [Meta Llama 3.3 70B] | [Qwen2.5-1.5B] | [SmolLM2-1.7B] |
| --- | --- | --- | --- |
| Root-cause match, all 12 | **10/12 (83.3%)** | 9/12 (75%) | 10/12 (83.3%) |
| Valid action token, all 12 | **12/12 (100%)** | 9/12 (75%) | 2/12 (16.7%) |
| Expected action, three built-in incidents | **1/3 (33.3%)** | 1/3 (33.3%) | 0/3 (0%) |
| Expected action, eight new labeled incidents | **6/8 (75%)** | 5/8 (62.5%) | 0/8 (0%) |
| Expected action, all 11 labeled incidents | **7/11 (63.6%)** | 6/11 (54.5%) | 0/11 (0%) |
| Expected action, all 11 ignoring case | **7/11 (63.6%)** | 7/11 (63.6%) | 1/11 (9.1%) |
| Joint success, all 11 labeled incidents | **7/11 (63.6%)** | 6/11 (54.5%) | 0/11 (0%) |

Llama’s practical advantage was formatting. Every reply began with an allowed token and supplied additional explanatory text. It led Qwen by one exact-action case, and normalization recovered one Qwen result on N5. Llama selected the reference restart on both N3 (deadlocked worker) and N7 (hung process), where Qwen selected scale-up and rollback respectively. On N2, Qwen selected the reference connection flush, while Llama chose a service restart for stale connections. On F1, Llama pointed to a timeout acquiring a connection from the database pool. The lexical rubric missed that phrasing, and the proposed `scale_up` remained different from the expected `increase_pool_size`. On F3, Llama recognized the inventory timeout and still recommended rolling back a release listed as healthy.

In N9, Llama said the missing evidence made the cause difficult to pinpoint and then proposed `restart`. That token passed the parser despite the case having no supported action. A complete action vocabulary and review gate therefore address different risks. The median observed two-turn time through the public browser route was **5.804 s** (range **4.956–8.818 s**). This includes network and provider overhead, so it is reported independently of the local timing comparison.

## 5. Discussion and limitations

### 5.1 Why [AI Incident Debugger Demo] led on the built-in incidents

The demo’s scenario lookup returns the intended action directly. F1 targets a constrained database connection pool, F2 targets a degraded release, and F3 targets queueing pressure from a slow upstream dependency. A free-form model must infer how the symptoms map to an allowed action and produce the exact token. Matching the demo’s known response therefore tests fixture coverage and consistency. The nine new cases probe how generative systems respond when the same services exhibit different failures.

The implementation gives operators controls around the proposal. Each review includes the evidence, diagnosis and proposed action. An unrelated investigation ID cannot unblock execution. After the operator decides, the app links the recorded outcome to the evidence and persists it across a local restart. These controls explain why the product can deliver a repeatable incident review even when a model alone supplies only a text recommendation.

### 5.2 Limits of the measurements

Lexical alignment is intentionally narrow. It can credit a response that names the correct mechanism while introducing an unsupported claim. For example, Qwen matched the worker saturation rubric in N8 but said a test worker did not improve throughput, reversing the supplied evidence. Conversely, case-sensitive action scoring rejects a token a human could readily interpret. That strictness matches what the application would accept, and it measures operational compatibility in this test.

The sample is small, synthetic and authored for this evaluation. Each reference action is a stipulated simulation outcome. For example, the demo scales order workers to mitigate an inventory dependency timeout. The local models used one decoding configuration each. Qwen’s diagnosis hit the 96-token cap in one case and SmolLM2’s in two. The public Llama replay used the same cases and prompts with a different runtime and unverified generation limits. Its result characterizes this public replay, including the disclosed stream correction. One diagnosis stream encountered before the final collection failed the pairing check and was replayed. All 12 cases appear in the final trace. Actual platform billing, concurrent load, production resolution, pending-workflow recovery and the approval timeout were outside the study. The authenticated application route was unavailable on this machine. [Cloudflare pricing and free allocation](https://developers.cloudflare.com/workers-ai/platform/pricing/)

## 6. Conclusion

[AI Incident Debugger Demo] was the most consistent system on its three built-in incidents. Its runtime translated a prepared, actionable plan into a reviewable proposal and preserved all six approval and rejection records across a restart. [Meta Llama 3.3 70B Instruct FP8 Fast] produced the most consistently parseable recommendations in the public model replay and led the exact-action comparison by one case over Qwen. The two models tied when capitalization was relaxed. The incident review and action validation remain material even with a better-formatted generative recommendation, as both the stale-connection and insufficient-telemetry cases illustrate.

## Reproducibility

The companion benchmark folder contains the [run instructions and model hashes](README.md), [case definitions](cases.json), [runner](run.mjs), [app traces](results/demo.json) and [restart verification](results/restart.json). The model traces include prompts, responses and score flags. The public replay retains original paired WebSocket chunks for both turns in each case. [Llama public replay](results/llama-playground.json) · [Qwen outputs](results/qwen.json) · [SmolLM2 outputs](results/smollm.json)

## References

- Chen, Y., et al. (2025). *AIOpsLab: A Holistic Framework to Evaluate AI Agents for Enabling Autonomous Clouds*. arXiv 2501.06706. [Paper](https://arxiv.org/abs/2501.06706)
- Jha, S., et al. (2025). *ITBench: Evaluating AI Agents across Diverse Real-World IT Automation Tasks*. Proceedings of the 42nd International Conference on Machine Learning, PMLR 267, 27134–27197. [Paper](https://proceedings.mlr.press/v267/jha25a.html)
- Zhang, X., et al. (2024). *FLASH: A Workflow Automation Agent for Diagnosing Recurring Incidents*. Microsoft Research. [Paper](https://www.microsoft.com/en-us/research/publication/flash-a-workflow-automation-agent-for-diagnosing-recurring-incidents/)
