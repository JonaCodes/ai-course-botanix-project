# 06 — Evaluation and learning demo

**Goal:** measure whether GraphRAG improves answers and evidence. Own `evaluation/`. Start manually from JSON, independent of implementation. These are evaluator-only references, never runtime prompt context or retrieval rules.

```mermaid
flowchart LR
  Q[Reviewed test questions] --> B[Baseline]
  Q --> G[GraphRAG]
  B --> S[Score answers and evidence]
  G --> S
  S --> R[Compare failures and explain]
```

## Reference cases (review manually)

| Case | Expected evidence / reasoning |
|---|---|
| Shannel leadership | MSG-061 explicitly names Steph; MSG-063 corroborates activity, not leadership alone. MSG-060 and MSG-065 add context. |
| Sage late delivery | MSG-066/072 promise and receipt; MSG-067 links booking PU-317; MSG-068/069 request and accept noon instead of 3 pm; MSG-070 reports noon departure; MSG-071 reports packed 1:30 pm and board still showing 3 pm. Likely scheduling mismatch; no proof who failed to update board. |
| Complaints | Manually label customer complaint threads, one primary category per incident. Count distinct threads by category, publish denominator and IDs. Review ambiguous cases together before freezing gold labels. |
| Selssen impact | MSG-002 exclusivity and 600 seeds/month; MSG-005/036/052 reported deliveries; MSG-017/018 planning yield 1 kg per 100 seeds; MSG-031/032/047/048/057/058 Buyfon standing monthly 4 kg and receipts. 600/100 = 6 kg planned capacity from this supply; 4/6 ≈ 67% of that capacity corresponds to Buyfon demand. Loss threatens 4 kg/month standing order if no alternative supply/inventory; timing, actual yield and financial impact unknown. |

## Build

1. Freeze a small JSON gold set with expected answer elements, required/optional evidence groups, prohibited unsupported assertions, and acceptable uncertainty. Include paraphrases and negative cases (e.g. who updated the board? what was the lost revenue?). Manually review; never include gold data in runtime indexing or prompts.
2. Run each mode with the same question, model, prompt and declared original-message context cap N. Pass evidenceLimit=N in every request; baseline topK=N and graph topK<=N make the cap available to both modes. Record each mode's effective topK, context IDs/count and source-context tokens from budget (null means unavailable). Choose N within 1–56 and report actual differences in context size; equal caps do not guarantee equal token budgets. Also record whole-corpus aggregate scope and full incident/message provenance separately, so broader access is explicit. Save output JSON, typed traces, latency, model versions and identity-mapping version; do not attribute gains to graph traversal alone when evidence budgets/access differ.
3. Measure evidence recall (required groups found / required groups), evidence precision (relevant cited messages / cited messages), answer correctness (manual rubric), and unsupported claims. Report complaint counting accuracy and numeric/unit accuracy separately. No need for an LLM judge.
4. Compare differences per question; do not assume graph mode always wins. Record extraction errors separately from retrieval errors and synthesis errors.

## Acceptance / learning

- Publish a short results table with actual measured values, effective retrieval limits, context counts/tokens and aggregate scope, not invented scores. Check trace fields against executed operations and review botanical-name provenance, unresolved mentions and distinct product forms separately from answer correctness.
- Each teammate demonstrates one component with actual input, output and a failed case.
- End-to-end demo: import → inspect graph → extract → index → ask → open original evidence → compare modes.
- Explain when ordinary RAG is sufficient, when multi-hop graph traversal helps, and how uncertainty is exposed.
