# 01 — Import the communication graph

**Goal:** learn property graphs and Cypher without an LLM. Own `src/import/` and its tests. Use the shared driver and [contracts](00-contracts.md).

```mermaid
flowchart LR
  J[JSON] --> V[Validate]
  V --> M[MERGE threads and messages]
  M --> R[MERGE addresses and relationships]
  R --> P[Resolve reply IDs]
```

## Build

1. Read the actual `data/emails.json` array; validate with Zod. IDs are not contiguous and replies need not be adjacent. Count threads, messages, distinct addresses and non-null reply references independently from JSON.
2. Create uniqueness constraints on Thread.id, Message.id and EmailAddress.address. Import thread, message, sender and each recipient in a transaction. Normalize domain casing; preserve supplied address identity. Preserve exact body and timezone-aware timestamp.
3. In a second pass link `REPLY_TO`; report unresolved IDs without inventing messages. Reimport must not duplicate nodes or edges. Fail clearly on conflicting duplicate message IDs.
4. Print counts; inspect THR-002 in Neo4j Browser.

Example Cypher (parameters supplied by TypeScript):

```cypher
MERGE (t:Thread {id: $threadId}) SET t.subject = $subject
MERGE (m:Message {id: $messageId})
SET m.body = $body, m.sentAt = datetime($sentAt)
MERGE (m)-[:IN_THREAD]->(t)
MERGE (a:EmailAddress {address: $sender})
MERGE (a)-[:SENT]->(m)
```

Add recipients and replies separately. Demonstrate `MATCH (m:Message)-[:IN_THREAD]->(t:Thread {id:'THR-002'}) RETURN m ORDER BY m.sentAt`.

## Acceptance / learning

- 42 threads, 56 messages, exact original bodies; computed address/reply counts match graph counts.
- MSG-005 replies to MSG-002; sender and recipient directions correct. Reimport twice, counts unchanged.
- Test invalid dates, duplicate IDs and unresolved replies using synthetic fixtures.
- Explain MATCH vs MERGE vs CREATE, transaction boundaries and why sender metadata needs no LLM.
- Handoff: populated Neo4j and message lookup. Packages 02/03 can start against JSON and mock persistence.
