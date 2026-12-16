import type { ManagedTransaction } from 'neo4j-driver';
import type { ImportPlan, PlannedMessage, PlannedThread } from './plan.js';

// Uniqueness constraints; IF NOT EXISTS makes re-running the import safe.
export const CONSTRAINTS = [
  'CREATE CONSTRAINT thread_id IF NOT EXISTS FOR (t:Thread) REQUIRE t.id IS UNIQUE',
  'CREATE CONSTRAINT message_id IF NOT EXISTS FOR (m:Message) REQUIRE m.id IS UNIQUE',
  'CREATE CONSTRAINT address IF NOT EXISTS FOR (a:EmailAddress) REQUIRE a.address IS UNIQUE',
];

export const MERGE_THREAD = `
MERGE (t:Thread {id: $id})
SET t.subject = $subject`;

// One thread's messages, senders and recipients. Runs inside one transaction per thread.
export const MERGE_THREAD_MESSAGES = `
UNWIND $messages AS m
MERGE (msg:Message {id: m.id})
SET msg.body = m.body, msg.sentAt = datetime(m.sentAt)
WITH msg, m
MATCH (t:Thread {id: m.threadId})
MERGE (msg)-[:IN_THREAD]->(t)
MERGE (s:EmailAddress {address: m.sender})
MERGE (s)-[:SENT]->(msg)
WITH msg, m
UNWIND m.recipients AS r
MERGE (a:EmailAddress {address: r})
MERGE (msg)-[:TO]->(a)`;

// Second pass: all messages exist before links are created.
export const MERGE_REPLIES = `
UNWIND $replies AS r
MATCH (from:Message {id: r.from})
MATCH (to:Message {id: r.to})
MERGE (from)-[:REPLY_TO]->(to)`;

export async function applyConstraints(tx: ManagedTransaction): Promise<void> {
  for (const statement of CONSTRAINTS) await tx.run(statement);
}

export async function writeThread(tx: ManagedTransaction, thread: PlannedThread, messages: PlannedMessage[]): Promise<void> {
  await tx.run(MERGE_THREAD, { id: thread.id, subject: thread.subject });
  await tx.run(MERGE_THREAD_MESSAGES, {
    messages: messages.map((m) => ({ ...m, threadId: thread.id })),
  });
}

export async function writeReplies(tx: ManagedTransaction, plan: ImportPlan): Promise<void> {
  await tx.run(MERGE_REPLIES, { replies: plan.replies });
}

export const COUNT_QUERIES = {
  threads: 'MATCH (t:Thread) RETURN count(t) AS n',
  messages: 'MATCH (m:Message) RETURN count(m) AS n',
  distinctAddresses: 'MATCH (a:EmailAddress) RETURN count(a) AS n',
  resolvedReplies: 'MATCH (:Message)-[r:REPLY_TO]->(:Message) RETURN count(r) AS n',
} as const;
