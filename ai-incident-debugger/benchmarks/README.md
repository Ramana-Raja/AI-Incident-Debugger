# Reproduce the incident debugger benchmark

Read the [benchmark report](AI-Incident-Debugger-Benchmark-Report.pdf) or the [research paper](AI-Incident-Debugger-Benchmark-Research-Paper.pdf). The paper is also available as an [editable Word document](AI-Incident-Debugger-Benchmark-Research-Paper.docx).

The local benchmark uses Node.js 22 or newer, the repository's installed dependencies, and two free Q4_K_M model files. Run the commands from `ai-incident-debugger`. The application is exercised through its real local HTTP endpoints. A companion public replay tests the app's configured Workers AI model with the same cases and prompts.

## 1. Run the application

Start with a fresh persistence directory for the benchmark. Leave the selected directory in place for the restart check.

```powershell
npm.cmd run dev -- --persist-to .wrangler/benchmark-state
```

In a second terminal, run the three built-in incidents with each decision.

```powershell
node benchmarks/run.mjs demo http://127.0.0.1:8787
```

Stop Wrangler, start it again with the exact same command and persistence directory, and verify the six saved records.

```powershell
node benchmarks/run.mjs restart http://127.0.0.1:8787
```

## 2. Run both model baselines

The recorded experiment used the Windows x64 CPU build of [llama.cpp b13043](https://github.com/ggml-org/llama.cpp/releases/tag/b13043), with eight inference threads and one slot. Download the two weights and match their SHA-256s before running. Both models use Apache 2.0.

| Model | Pinned file | SHA-256 |
| --- | --- | --- |
| Qwen2.5-1.5B-Instruct | [Q4_K_M](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf) | `6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e` |
| SmolLM2-1.7B-Instruct | [Q4_K_M](https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct-GGUF/resolve/2d4a76a30b4af41ecd395c35725ac11688d4cfe4/smollm2-1.7b-instruct-q4_k_m.gguf) | `decd2598bc2c8ed08c19adc3c8fdd461ee19ed5708679d1c54ef54a5a30d4f33` |

Run the models in sequence. Start Qwen in one terminal, where `llama-server.exe` is on `PATH` and the model file is in the current directory.

```powershell
llama-server.exe --model qwen2.5-1.5b-instruct-q4_k_m.gguf --alias qwen2.5-1.5b-instruct-q4_k_m --host 127.0.0.1 --port 8794 -t 8 -c 2048 -ngl 0 -np 1
```

Once the server is ready, run the benchmark from the application directory.

```powershell
node benchmarks/run.mjs qwen http://127.0.0.1:8794
```

Stop Qwen's server and repeat for SmolLM2.

```powershell
llama-server.exe --model smollm2-1.7b-instruct-q4_k_m.gguf --alias smollm2-1.7b-instruct-q4_k_m --host 127.0.0.1 --port 8795 -t 8 -c 2048 -ngl 0 -np 1
node benchmarks/run.mjs smollm http://127.0.0.1:8795
```

## Read the results

Recalculate and check the saved scores, including the paired chunks from the hosted replay, with the summary command. It reads the existing result files without sending requests or replacing them.

```powershell
node benchmarks/run.mjs summary
```

- [`cases.json`](cases.json) holds expected causes, case-specific regular expressions, expected actions, and the nine additional incident summaries. F1–F3 use the evidence returned by the real app. N9 is intentionally underspecified and has no expected action.
- [`results/demo.json`](results/demo.json) contains six API traces, with predecision state and stored records. Count the three distinct case IDs when comparing accuracy. Count all six traces for workflow outcomes or timing.
- [`results/restart.json`](results/restart.json) records the replayed readbacks after stopping and restarting Wrangler with the same persistence directory.
- [`results/qwen.json`](results/qwen.json) and [`results/smollm.json`](results/smollm.json) contain input evidence, model text, token counts, wall-clock times, and metric flags. `causeMatch` measures lexical agreement with the expected cause. `actionValid` checks the first token against the app's allowed actions. `actionMatch` checks that token against the case label, and is null for N9.
- [`results/llama-playground.json`](results/llama-playground.json) contains the public replay of [Meta Llama 3.3 70B Instruct FP8 Fast]. It uses the same case IDs, prompts and score flags as the two local results. `streamDeltas` contains the original ordered text chunks for each captured turn. Each adjacent pair is identical. Concatenate the first member of each pair and trim the result to recover the scored text.
- [`run.mjs`](run.mjs) replaces the corresponding result file on rerun. The model files are written after each completed case, so confirm each has 12 rows before aggregating. Inference timings exclude loading weights and include both HTTP generation calls. The demo timing uses a 50 ms polling interval and includes the start request and time to observe `review`.

## Replay the configured model in the public playground

Open [Compare mode](https://playground.ai.cloudflare.com/compare). Select **Meta** and **Llama 3.3 70B (fp8 fast)** in pane A. Set **Temperature** to **Precise** and leave **Source** empty. Use the two `system` instructions stored in the replay trace. In a fresh chat, paste the diagnosis instruction into **Instructions** and send the case's `input` as JSON. In another fresh chat, paste the action instruction and send the first turn's diagnosis. Check the browser's WebSocket frames for the pane A completion if the preview duplicates streamed text. Capture and verify the original chunk sequence before collapsing identical pairs. The study scored pane A only and used no authenticated Workers AI application binding.
