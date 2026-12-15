# Botanix — GraphRAG learning project

Build a small TypeScript + Neo4j investigation tool for the [course assignment](https://github.com/odeds/ai-course-botanix-project/blob/main/retrieval/README.md). The [dataset](https://github.com/odeds/ai-course-botanix-project/blob/main/retrieval/data/emails.json) contains 42 threads and 56 messages (inspected on main, blob `d6013a2c5a4f15ccdca2ccd8bd4f62dda7becb69`). Use the original JSON unchanged. The objective is understanding retrieval, not building an enterprise platform.

## Architecture

```mermaid
flowchart LR
  J[emails.json] --> A[01 Import]
  A --> N[(Neo4j)]
  J --> B[02 Extract knowledge]
  B --> N
  J --> C[03 Baseline retrieval]
  C --> N
  N --> D[04 Graph investigation]
  C --> D
  D --> E[05 React UI]
  F[06 Evaluation] --> C
  F --> D
```

## Work packages

| Document | Deliverable | Dependencies at runtime |
|---|---|---|
| [01 Import](01-import.md) | Deterministic communication graph | None |
| [02 Knowledge extraction](02-extraction.md) | Evidence-backed entities and claims | 01 for persistence |
| [03 Baseline retrieval](03-baseline.md) | Keyword and vector retrieval | 01 for persistence |
| [04 Graph investigation](04-investigation.md) | Multi-hop retrieval, aggregation, calculations | 01–03 |
| [05 UI](05-ui.md) | Investigation workbench | 04 API |
| [06 Evaluation](06-evaluation.md) | Reproducible comparison and demo | 03–05 |

Read [shared contracts](00-contracts.md) together before starting. Each package has its own source directory and tests; use fixtures or mocks until dependencies land. Runtime dependencies are not blockers to starting work.

Suggested split for three people: A = 01 + 03, B = 02 + 04, C = 05 + 06. For four people split 02 and 04. Assign owners yourselves; no names are assumed. One person integrates shared contracts and root configuration first. Work in separate branches, coordinate schema changes, and integrate in dependency order. No PR is requested by this plan.

## Scope and stack

Keep plant identity (common/scientific names and reviewed provenance) separate from product forms; use the shared resolution rules. Retrieval limits, typed investigation traces and evaluation budgets are defined in [00](00-contracts.md).

Node.js + TypeScript, official neo4j-driver, Neo4j Community in Docker, Zod, Fastify, React/Vite, Vitest. Use one configurable LLM and embedding provider (agree as a team), native Neo4j vector search or exact cosine over 56 vectors if simpler. Pin compatible versions at setup. No agent framework, queues, separate vector DB, auth, cloud deployment, or email provider integration. Cytoscape.js is optional; a simple graph/path view is sufficient.

## Learning rule for all packages

Before generating code, draw the input/output and predict a result manually. Ask the coding agent to explain each core function, show one concrete trace, run tests, and record one failure and how it was fixed. Keep a short `NOTES.md` in each module: what we learned, decisions, limitations, commands, and one example. Never accept an answer solely because it looks plausible. Do not hardcode the four assignment answers into runtime retrieval.

## Done means

All four assignment questions work on the actual dataset, each answer shows source IDs, exact source excerpts, retrieval steps and missing/conflicting evidence. Compare plain retrieval vs graph retrieval on identical questions. A teammate can run the demo locally and explain each stage. The provided documents are plans, not implemented or tested code.
