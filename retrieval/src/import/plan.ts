import { EmailDatasetSchema, type EmailThread, type EmailMessage } from './schema.js';
import { normalizeAddress } from './normalize.js';

export interface PlannedThread {
  id: string;
  subject: string;
}

export interface PlannedMessage {
  id: string;
  threadId: string;
  sentAt: string; // ISO with offset, passed to Neo4j datetime()
  body: string;
  sender: string;
  recipients: string[]; // normalized, de-duplicated, order preserved
}

export interface PlannedReply {
  from: string; // replying message
  to: string; // replied-to message
}

export interface UnresolvedReply {
  messageId: string;
  inReplyTo: string;
}

export interface ImportPlan {
  threads: PlannedThread[];
  messages: PlannedMessage[];
  addresses: string[];
  replies: PlannedReply[];
  unresolvedReplies: UnresolvedReply[];
  counts: {
    threads: number;
    messages: number;
    distinctAddresses: number;
    nonNullReplyReferences: number;
    resolvedReplies: number;
    unresolvedReplies: number;
  };
}

export class ConflictError extends Error {}

function sameMessage(a: EmailMessage, b: EmailMessage): boolean {
  return (
    a.message_id === b.message_id &&
    a.in_reply_to === b.in_reply_to &&
    a.sent_at === b.sent_at &&
    a.sender === b.sender &&
    a.body === b.body &&
    a.to.length === b.to.length &&
    a.to.every((addr, i) => addr === b.to[i])
  );
}

function sameThread(a: EmailThread, b: EmailThread): boolean {
  return (
    a.thread_id === b.thread_id &&
    a.subject === b.subject &&
    a.messages.length === b.messages.length &&
    a.messages.every((m, i) => sameMessage(m, b.messages[i]))
  );
}

/**
 * Validates the raw dataset and builds the import plan without touching Neo4j.
 * Counts are computed from the parsed JSON so the graph can be checked against them.
 */
export function buildImportPlan(raw: unknown): ImportPlan {
  const dataset = EmailDatasetSchema.parse(raw);

  const threadsById = new Map<string, EmailThread>();
  const messagesById = new Map<string, { message: EmailMessage; threadId: string }>();
  const threads: PlannedThread[] = [];
  const messages: PlannedMessage[] = [];

  for (const thread of dataset) {
    const existing = threadsById.get(thread.thread_id);
    if (existing) {
      if (!sameThread(existing, thread)) {
        throw new ConflictError(`conflicting duplicate thread ID ${thread.thread_id}`);
      }
      continue; // identical duplicate, imported once
    }
    threadsById.set(thread.thread_id, thread);
    threads.push({ id: thread.thread_id, subject: thread.subject });

    for (const message of thread.messages) {
      const seen = messagesById.get(message.message_id);
      if (seen) {
        if (!sameMessage(seen.message, message) || seen.threadId !== thread.thread_id) {
          throw new ConflictError(`conflicting duplicate message ID ${message.message_id}`);
        }
        continue;
      }
      messagesById.set(message.message_id, { message, threadId: thread.thread_id });
      messages.push({
        id: message.message_id,
        threadId: thread.thread_id,
        sentAt: message.sent_at,
        body: message.body,
        sender: normalizeAddress(message.sender),
        recipients: [...new Set(message.to.map(normalizeAddress))],
      });
    }
  }

  const addresses = new Set<string>();
  for (const m of messages) {
    addresses.add(m.sender);
    m.recipients.forEach((r) => addresses.add(r));
  }

  const replies: PlannedReply[] = [];
  const unresolvedReplies: UnresolvedReply[] = [];
  let nonNullReplyReferences = 0;
  for (const message of messages) {
    const original = messagesById.get(message.id)!.message;
    if (original.in_reply_to === null) continue;
    nonNullReplyReferences += 1;
    if (messagesById.has(original.in_reply_to)) {
      replies.push({ from: message.id, to: original.in_reply_to });
    } else {
      unresolvedReplies.push({ messageId: message.id, inReplyTo: original.in_reply_to });
    }
  }

  return {
    threads,
    messages,
    addresses: [...addresses],
    replies,
    unresolvedReplies,
    counts: {
      threads: threads.length,
      messages: messages.length,
      distinctAddresses: addresses.size,
      nonNullReplyReferences,
      resolvedReplies: replies.length,
      unresolvedReplies: unresolvedReplies.length,
    },
  };
}
