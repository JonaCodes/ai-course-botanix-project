import type { Driver } from 'neo4j-driver';
import { buildImportPlan, type ImportPlan, type PlannedMessage } from './plan.js';
import { applyConstraints, writeReplies, writeThread, COUNT_QUERIES } from './graph.js';

export interface GraphCounts {
  threads: number;
  messages: number;
  distinctAddresses: number;
  resolvedReplies: number;
}

export interface ImportResult {
  plan: ImportPlan;
  graph: GraphCounts;
}

/**
 * Imports the dataset. Safe to run repeatedly: every write is a MERGE.
 * Counts are read back for the whole `database`, so use a database that holds only this dataset.
 */
export async function importDataset(driver: Driver, database: string, raw: unknown): Promise<ImportResult> {
  const plan = buildImportPlan(raw);
  const session = driver.session({ database });
  try {
    await session.executeWrite((tx) => applyConstraints(tx));

    const messagesByThread = new Map<string, PlannedMessage[]>();
    for (const message of plan.messages) {
      const list = messagesByThread.get(message.threadId) ?? [];
      list.push(message);
      messagesByThread.set(message.threadId, list);
    }
    for (const thread of plan.threads) {
      await session.executeWrite((tx) => writeThread(tx, thread, messagesByThread.get(thread.id) ?? []));
    }

    await session.executeWrite((tx) => writeReplies(tx, plan));

    const graph = await readCounts(driver, database);
    return { plan, graph };
  } finally {
    await session.close();
  }
}

export async function readCounts(driver: Driver, database: string): Promise<GraphCounts> {
  const session = driver.session({ database, defaultAccessMode: 'READ' });
  try {
    const read = async (query: string): Promise<number> => {
      const result = await session.executeRead((tx) => tx.run(query));
      return Number(result.records[0].get('n').toString());
    };
    return {
      threads: await read(COUNT_QUERIES.threads),
      messages: await read(COUNT_QUERIES.messages),
      distinctAddresses: await read(COUNT_QUERIES.distinctAddresses),
      resolvedReplies: await read(COUNT_QUERIES.resolvedReplies),
    };
  } finally {
    await session.close();
  }
}

/** Returns mismatches between the JSON-derived plan and the graph. Empty means they agree. */
export function compareCounts(plan: ImportPlan, graph: GraphCounts): string[] {
  const expected = {
    threads: plan.counts.threads,
    messages: plan.counts.messages,
    distinctAddresses: plan.counts.distinctAddresses,
    resolvedReplies: plan.counts.resolvedReplies,
  };
  return (Object.keys(expected) as (keyof GraphCounts)[])
    .filter((k) => expected[k] !== graph[k])
    .map((k) => `${k}: expected ${expected[k]}, graph has ${graph[k]}`);
}
