# 00 — Shared contracts (agree before coding)

Keep this file the single source of truth. All other packages may use mocks implementing these interfaces. Proposed layout under `retrieval/` (do not overwrite the assignment README or data):

```text
retrieval/
  data/emails.json
  plan/                      # these documents
  src/shared/                # shared types, driver, configuration
  src/import/                # package 01
  src/extraction/            # package 02
  src/baseline/              # package 03
  src/investigation/         # package 04 + HTTP routes
  ui/                        # package 05
  evaluation/                # package 06
  package.json, compose.yaml, .env.example
```

```mermaid
flowchart LR
  T[Thread] <-->|IN_THREAD| M[Message]
  A[EmailAddress] -->|SENT| M
  M -->|TO| R[EmailAddress]
  M -->|REPLY_TO| P[Message]
  C[Claim] -->|SUPPORTED_BY| M
  C -->|SUBJECT| S[Entity]
  C -->|OBJECT| O[Entity]
  C -->|CONTEXT| X[Entity]
```

`IN_THREAD` is directed Message → Thread (the diagram groups them). All other arrows are literal. No direct extracted facts are authoritative; use claim nodes. Keep one generic `Entity` label with `kind` (person, organization, product, project, booking). Add other kinds only after team agreement. An email address is not automatically a person or employer.

```ts
export interface EmailThread {
  thread_id: string; subject: string; messages: EmailMessage[];
}
export interface EmailMessage {
  message_id: string; in_reply_to: string | null; sent_at: string;
  sender: string; to: string[]; body: string;
}
export interface Evidence { messageId: string; quote: string }
export interface Entity { id: string; kind: string; name: string; aliases: string[] }
export interface Claim {
  id: string; predicate: string; subjectId: string;
  objectId?: string; contextIds: string[]; value?: string;
  quantity?: number; unit?: string; period?: string;
  eventDate?: string; assertedAt: string;
  modality: 'asserted' | 'requested' | 'booked' | 'reported' | 'inferred';
  evidence: Evidence[];
}
export interface Hit { messageId: string; score: number }
export interface Step {
  kind: 'search' | 'traverse' | 'aggregate' | 'calculate';
  explanation: string; messageIds: string[]; query?: string;
}
export interface Investigation {
  answer: string; evidence: Evidence[]; steps: Step[];
  gaps: string[]; conflicts: string[];
  graph: { nodes: {id: string; label: string; kind: string}[];
           edges: {source: string; target: string; label: string}[] };
}
export interface Retriever { search(question: string, k: number): Promise<Hit[]> }
export interface Embedder { embed(text: string): Promise<number[]> }
```

Neo4j property map: `Thread.id`, `Message.id`, `Message.body`, `Message.sentAt` (Neo4j datetime), `EmailAddress.address`, `Entity.id/kind/name/aliases`, `Claim.id/predicate/value/quantity/unit/period/eventDate/assertedAt/modality`. `SUPPORTED_BY` has `quotes: string[]` per message. Claim role IDs map to relationships, not nested objects. Store message embedding and model ID on Message. Normalize all timestamps to ISO strings at API boundary. Use stable IDs and parameterized Cypher. Do not store arbitrary nested JSON as Neo4j properties. Validate evidence as exact substrings and deduplicate quotes.

HTTP contracts (04 owns route registration; 05 consumes):
- `GET /api/messages/:id` → EmailMessage plus threadId and subject, 404 if missing.
- `POST /api/investigate` with `{question, mode: "keyword" | "vector" | "graph"}` → Investigation.
- Return explicit errors, not mock success. UI can use fixtures matching the contract.

Setup owner provides `.env.example`, driver lifecycle, schema migrations per module and scripts `npm run import`, `npm run extract`, `npm run index`, `npm run dev`, `npm test`, `npm run evaluate`. No secrets committed. Record model/version and embedding dimension; changing models requires rebuilding the relevant index. Use a dedicated test database or isolated container. Agree on changes to this contract before implementation.

Learning check: explain why a message, a claim and an entity are different objects; why IDs must stay stable; and why evidence belongs to a claim rather than an entire thread.
