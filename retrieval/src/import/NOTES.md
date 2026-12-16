# 01 Import — notes

**What it does:** validates `data/emails.json` with Zod, computes expected counts from the JSON, then writes threads, messages, senders and recipients (`MERGE`) per thread, and `REPLY_TO` links in a second pass. Afterwards it compares graph counts with the JSON counts.

**Commands**
- `npm test` — unit tests (no database needed). Integration test runs only when `NEO4J_TEST_URI`, `NEO4J_TEST_PASSWORD` and `NEO4J_TEST_WIPE=yes` are set.
- `NEO4J_PASSWORD=... npm run import` — imports into `NEO4J_DATABASE`.
- `docker compose up -d` (needs `NEO4J_PASSWORD` in `.env`) — local Neo4j Community.

**Decisions**
- Addresses: whitespace trimmed, domain lowercased, local part kept as supplied.
- Duplicate IDs: identical duplicates are imported once; differing content fails with `ConflictError`.
- Unresolved `in_reply_to` values are reported, never turned into messages.
- Re-running is safe: constraints use `IF NOT EXISTS` and all writes are `MERGE`.
- Transactions: one per thread, then one for replies.

**Limitations**
- The count comparison reads `REPLY_TO` across the whole database, so use a dedicated database.
- Integration test wipes the test database (`DETACH DELETE`) before running; it is gated by `NEO4J_TEST_WIPE=yes`.
- Count checks read the whole database, so the target database must hold only this dataset.

**Example:** `MSG-005` (THR-002) is sent by `liv@selssen.example` and replies to `MSG-002`.
