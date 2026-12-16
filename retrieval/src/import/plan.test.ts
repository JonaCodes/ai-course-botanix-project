import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildImportPlan, ConflictError } from './plan.js';
import { normalizeAddress } from './normalize.js';

const dataset = JSON.parse(readFileSync(new URL('../../data/emails.json', import.meta.url), 'utf8')) as unknown[];

function message(overrides: Record<string, unknown> = {}) {
  return {
    message_id: 'MSG-X',
    in_reply_to: null,
    sent_at: '2020-01-03T16:13:00+01:00',
    sender: 'a@example.test',
    to: ['b@example.test'],
    body: 'Hello',
    ...overrides,
  };
}

function thread(messages: unknown[], overrides: Record<string, unknown> = {}) {
  return { thread_id: 'THR-X', subject: 'Subject', messages, ...overrides };
}

describe('buildImportPlan on the real dataset', () => {
  it('counts threads, messages, addresses and reply references from the JSON', () => {
    const plan = buildImportPlan(dataset);
    expect(plan.counts).toEqual({
      threads: 42,
      messages: 56,
      distinctAddresses: 41,
      nonNullReplyReferences: 14,
      resolvedReplies: 14,
      unresolvedReplies: 0,
    });
  });

  it('links MSG-005 to MSG-002 as a reply, with sender and recipient preserved', () => {
    const plan = buildImportPlan(dataset);
    expect(plan.replies).toContainEqual({ from: 'MSG-005', to: 'MSG-002' });
    const msg5 = plan.messages.find((m) => m.id === 'MSG-005');
    expect(msg5).toMatchObject({
      threadId: 'THR-002',
      sender: 'liv@selssen.example',
      recipients: ['michael@botanix.example'],
    });
  });
});

describe('buildImportPlan validation', () => {
  it('rejects a timestamp without an offset', () => {
    expect(() => buildImportPlan([thread([message({ sent_at: '2020-01-03T16:13:00' })])])).toThrow();
  });

  it('rejects an impossible calendar date', () => {
    expect(() => buildImportPlan([thread([message({ sent_at: '2020-02-30T10:00:00+01:00' })])])).toThrow();
  });

  it('rejects an empty recipient list', () => {
    expect(() => buildImportPlan([thread([message({ to: [] })])])).toThrow();
  });

  it('fails on conflicting duplicate message IDs', () => {
    const a = message({ body: 'first' });
    const b = message({ body: 'second' });
    expect(() => buildImportPlan([thread([a, b])])).toThrow(ConflictError);
  });

  it('accepts an identical duplicate message once', () => {
    const m = message();
    const plan = buildImportPlan([thread([m, m])]);
    expect(plan.counts.messages).toBe(1);
  });

  it('reports unresolved reply references without inventing messages', () => {
    const plan = buildImportPlan([thread([message({ in_reply_to: 'MSG-NOPE' })])]);
    expect(plan.unresolvedReplies).toEqual([{ messageId: 'MSG-X', inReplyTo: 'MSG-NOPE' }]);
    expect(plan.replies).toHaveLength(0);
    expect(plan.counts.messages).toBe(1);
  });

  it('keeps reply links that cross threads when the target exists', () => {
    const first = thread([message({ message_id: 'MSG-A' })], { thread_id: 'T1' });
    const second = thread([message({ message_id: 'MSG-B', in_reply_to: 'MSG-A' })], { thread_id: 'T2' });
    expect(buildImportPlan([first, second]).replies).toEqual([{ from: 'MSG-B', to: 'MSG-A' }]);
  });
});

describe('normalizeAddress', () => {
  it('lowercases only the domain and trims whitespace', () => {
    expect(normalizeAddress('  Ines.Lee@BrindleWorks.Example ')).toBe('Ines.Lee@brindleworks.example');
  });

  it('rejects a value without a local part', () => {
    expect(() => normalizeAddress('@example.test')).toThrow();
  });
});
