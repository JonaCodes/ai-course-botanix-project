# 04 — Graph investigation and answer generation

**Goal:** learn how graph traversal, aggregation and calculation supplement similarity search. Own `src/investigation/` and HTTP endpoints. Use [contracts](00-contracts.md). Start with a tiny hand-built graph or mocked Retriever before 01–03 finish.

```mermaid
flowchart LR
  Q[Question] --> S[Search seeds]
  S --> E[Find linked entities and claims]
  E --> G[Bounded graph expansion]
  G --> A[Aggregate or calculate if needed]
  A --> L[LLM answer with sources]
  L --> R[Answer and actual trace]
```

## Build

1. Use keyword/vector seeds and exact entity/booking IDs. Expand from messages to claims and entities, then related claims and messages. Also follow thread/reply edges when helpful. Limit expansion (e.g. 2–3 logical hops, 30 messages); avoid sender hubs overwhelming evidence. Log actual query templates, parameters, returned IDs and counts.
2. Implement reusable parameterized query templates for project lookup, event timelines, complaint counts and supply dependencies. Select via a small intent router; no arbitrary generated write queries or hardcoded answers.
3. Build a timeline across threads by shared booking/entity ID. Sort timestamped events and distinguish observed events from inferred causes.
4. Aggregate complaints in Cypher by primary category and distinct incident ID (thread ID for this dataset); return supporting IDs, not merely a number. Run over the whole complaint graph, not top-k messages.
5. For dependency analysis, use numeric facts with units and deterministic TypeScript calculations. Example: seeds/month × kg/seed = planned kg/month; compare with customer's standing order. Report assumptions and do not infer revenue without prices.
6. Generate an answer only from returned evidence; validate cited IDs/quotes and expose missing/conflicting evidence. Baseline and graph modes share answer prompt and response shape. Serve routes defined in 00; use read-only parameterized queries for investigation.

Example traversal from evidence to shared context (entity roles):

```cypher
MATCH (m:Message {id:$id})<-[:SUPPORTED_BY]-(c:Claim)
MATCH (c)-[:SUBJECT|OBJECT|CONTEXT]->(e:Entity)
MATCH (e)<-[:SUBJECT|OBJECT|CONTEXT]-(other:Claim)
      -[:SUPPORTED_BY]->(source:Message)
RETURN DISTINCT source.id AS id, e.name AS via LIMIT 30
```

Do not stop at this generic query: exact booking and domain-specific constraints improve precision.

## Acceptance / learning

- Demonstrate PU-317 bridging packing and courier threads; include customer delivery promise and receipt, identify stale board timing as inference, not proof of who failed to update it.
- Show complaint counts and denominator; trace one category back to original messages.
- Show Selssen → seeds → planning yield → fresh lemon balm → Buyfon, with calculation and limitations.
- Test no evidence, conflicting claims, irrelevant seeds, and absent quantities. No fabricated trace steps or uncited claims.
- Explain multi-hop retrieval versus chain-of-thought: trace actual database actions, not hidden model reasoning. Handoff API and sample responses to 05/06.
