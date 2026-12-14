# 03 — Keyword and vector baseline

**Goal:** establish what ordinary RAG can do before adding graph traversal. Own `src/baseline/`. Can develop on JSON without 01; implement the shared Retriever interface.

```mermaid
flowchart LR
  Q[Question] --> K[Keyword search]
  Q --> V[Embed question]
  V --> C[Cosine similarity]
  K --> H[Ranked email IDs]
  C --> H
```

## Build

1. One short message = one retrieval document. Include thread subject plus body in searchable text; keep original source separately. No chunking needed for this corpus.
2. Implement keyword retrieval (Neo4j full-text index or transparent token scoring). Implement vector retrieval using the same embedding model for query and documents; cache embeddings. Exact cosine over 56 vectors is acceptable and easier to explain; optionally compare native Neo4j vector index.
3. Return ranked message IDs and scores; use deterministic tie-breaking. Expose top-k (default 5) and retrieval method. For answer generation use the same prompt/model as 04 and same citation policy, without silently traversing the graph in baseline mode.
4. Optional experiment: combine ranks using reciprocal rank fusion, not raw incomparable scores.

Example cosine similarity:

```ts
const cosine = (a: number[], b: number[]) => {
  if (a.length !== b.length || !a.length) throw Error('dimension mismatch');
  const dot = a.reduce((s, x, i) => s + x * b[i], 0);
  const norm = (v: number[]) => Math.sqrt(v.reduce((s, x) => s + x*x, 0));
  const den = norm(a) * norm(b);
  if (!den) throw Error('zero vector');
  return dot / den;
};
```

## Acceptance / learning

- Rank the 56 actual messages for “who runs the Centella project for Shannel?” and “why was the Sage delivery late?” Print IDs and scores.
- Compare keyword vs semantic matches; note whether PU-317 emails appear without graph expansion.
- Test cosine, ties, empty queries and embedding dimension mismatch. Record provider/model and indexing cost.
- Explain why similarity is not truth, and why top-k can miss a necessary piece of evidence.
- Handoff: Retriever implementations and index command. 04 can use a fake ranked list while you build.
