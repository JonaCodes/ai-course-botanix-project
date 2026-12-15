import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Driver } from 'neo4j-driver';
import { createDriver } from '../shared/neo4j.js';
import { compareCounts, importDataset, readCounts } from './import.js';

// Runs only when NEO4J_TEST_URI is set and NEO4J_TEST_WIPE=yes. The wipe deletes
// every node in NEO4J_TEST_DATABASE, so point it at a dedicated test database only.
const uri = process.env.NEO4J_TEST_URI;
const database = process.env.NEO4J_TEST_DATABASE ?? 'neo4j';
const user = process.env.NEO4J_TEST_USER ?? 'neo4j';
const password = process.env.NEO4J_TEST_PASSWORD;
const dataset = JSON.parse(readFileSync(new URL('../../data/emails.json', import.meta.url), 'utf8')) as unknown;

const wipeConfirmed = process.env.NEO4J_TEST_WIPE === 'yes';

describe.skipIf(!uri || !password || !wipeConfirmed)('Neo4j import (integration)', () => {
  let driver: Driver;

  beforeAll(async () => {
    driver = createDriver({ uri: uri!, user, password: password!, database });
    const session = driver.session({ database });
    await session.run('MATCH (n) DETACH DELETE n');
    await session.close();
  });

  afterAll(async () => {
    await driver?.close();
  });

  it('imports the dataset and matches the JSON counts', async () => {
    const { plan, graph } = await importDataset(driver, database, dataset);
    expect(compareCounts(plan, graph)).toEqual([]);
  });

  it('is idempotent: a second import leaves counts unchanged', async () => {
    const before = await readCounts(driver, database);
    const { plan, graph } = await importDataset(driver, database, dataset);
    expect(graph).toEqual(before);
    expect(compareCounts(plan, graph)).toEqual([]);
  });

  it('stores exact bodies and timezone-aware timestamps', async () => {
    const session = driver.session({ database, defaultAccessMode: 'READ' });
    const result = await session.run(
      "MATCH (m:Message {id: 'MSG-001'}) RETURN m.body AS body, toString(m.sentAt) AS sentAt",
    );
    await session.close();
    const row = result.records[0];
    expect(row.get('body')).toBe('Anna, I\'m frustrated that the peppermint arrived this afternoon. You promised it before our Friday morning trial. We had to give the bench to someone else. Please explain what went wrong.');
    expect(row.get('sentAt')).toContain('+01:00');
  });
});
