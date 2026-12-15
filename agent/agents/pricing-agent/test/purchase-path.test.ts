import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import test from "node:test";
import type { CatalogOffer, OfferFilters } from "../interfaces.ts";
import { catalogUrl, fetchPlantOffers, searchPlants, toPriceOffers, type CatalogReader } from "../lib/catalog.ts";
import { calculateCheapestPurchase } from "../lib/price-calculator.ts";
import { DEFAULT_OFFER_MAP } from "../lib/page-fields.ts";

type PurchaseLine = { supplier: string; grams: number; lineUsd: number };

type ExpectedPurchase =
  | { feasible: true; totalUsd: number; lines: PurchaseLine[] }
  | { feasible: false; availableGrams: number };

type Order = {
  ask: string;
  plant: string;
  grams: number;
  form?: string;
  origin?: string;
  expected: ExpectedPurchase;
};

const orders: Order[] = [
  {
    ask: "2 kg dry gotu kola from France",
    plant: "gotu kola",
    grams: 2000,
    form: "Dry",
    origin: "France",
    expected: {
      feasible: true,
      totalUsd: 23.85,
      lines: [
        { supplier: "Juniper & Row", grams: 1500, lineUsd: 14.25 },
        { supplier: "Stone Mill Botanicals", grams: 500, lineUsd: 9.6 },
      ],
    },
  },
  {
    ask: "500 g dry gotu kola from France",
    plant: "gotu kola",
    grams: 500,
    form: "Dry",
    origin: "France",
    expected: {
      feasible: true,
      totalUsd: 4.8,
      lines: [{ supplier: "Juniper & Row", grams: 500, lineUsd: 4.8 }],
    },
  },
  {
    ask: "1 kg dry chamomile from France",
    plant: "chamomile",
    grams: 1000,
    form: "Dry",
    origin: "France",
    expected: { feasible: false, availableGrams: 500 },
  },
  {
    ask: "200 g of chamomile",
    plant: "chamomile",
    grams: 200,
    expected: {
      feasible: true,
      totalUsd: 1.98,
      lines: [{ supplier: "Merewood Herb Supply", grams: 200, lineUsd: 1.98 }],
    },
  },
  {
    ask: "1 kg dry sage from France",
    plant: "sage",
    grams: 1000,
    form: "Dry",
    origin: "France",
    expected: {
      feasible: true,
      totalUsd: 28.5,
      lines: [{ supplier: "Juniper & Row", grams: 1000, lineUsd: 28.5 }],
    },
  },
  {
    ask: "500 g of sage from Greece",
    plant: "sage",
    grams: 500,
    origin: "Greece",
    expected: {
      feasible: true,
      totalUsd: 9.6,
      lines: [{ supplier: "Merewood Herb Supply", grams: 500, lineUsd: 9.6 }],
    },
  },
  {
    ask: "1.5 kg of peppermint from the United States",
    plant: "peppermint",
    grams: 1500,
    origin: "United States",
    expected: {
      feasible: true,
      totalUsd: 14.25,
      lines: [{ supplier: "Juniper & Row", grams: 1500, lineUsd: 14.25 }],
    },
  },
  {
    ask: "800 g of dry lemon balm",
    plant: "lemon balm",
    grams: 800,
    form: "Dry",
    expected: {
      feasible: true,
      totalUsd: 15.2,
      lines: [{ supplier: "Vale Herb Growers", grams: 800, lineUsd: 15.2 }],
    },
  },
  {
    ask: "400 g of calendula from Egypt",
    plant: "calendula",
    grams: 400,
    origin: "Egypt",
    expected: {
      feasible: true,
      totalUsd: 3.88,
      lines: [{ supplier: "Vale Herb Growers", grams: 400, lineUsd: 3.88 }],
    },
  },
  {
    ask: "1 kg of holy basil from India",
    plant: "holy basil",
    grams: 1000,
    origin: "India",
    expected: {
      feasible: true,
      totalUsd: 9.5,
      lines: [{ supplier: "Kaveri Herb Co.", grams: 1000, lineUsd: 9.5 }],
    },
  },
];

const catalog = loadRenderedCatalog();
const SAMPLES = 40;

for (const order of orders) {
  test(order.ask, async () => {
    const reader = htmlReader();
    const plants = await searchPlants(order.plant, reader);
    assert.equal(plants.length, 1);

    const filtered = await buyFromFilteredUrl(plants[0].id, order, reader);
    const local = await buyFromCrawlerOutput(plants[0].id, order, reader);
    assert.deepEqual(purchaseOf(filtered.result), order.expected);
    assert.deepEqual(purchaseOf(local.result), order.expected);

    const filteredMs = median(await sample(plants[0].id, order, "url"));
    const localMs = median(await sample(plants[0].id, order, "output"));
    console.log(`${order.ask}: filtered URL ${filteredMs.toFixed(2)} ms, filter after crawl ${localMs.toFixed(2)} ms`);
  });
}

function purchaseOf(result: ReturnType<typeof calculateCheapestPurchase>): ExpectedPurchase {
  if (!result.feasible) return { feasible: false, availableGrams: result.availableGrams };
  return {
    feasible: true,
    totalUsd: result.totalUsd,
    lines: result.lines.map(({ supplier, grams, lineUsd }) => ({ supplier, grams, lineUsd })),
  };
}

async function buyFromFilteredUrl(plantId: string, order: Order, reader: CatalogReader) {
  const started = performance.now();
  const offers = await fetchPlantOffers(plantId, filtersOf(order), reader);
  const result = calculateCheapestPurchase({ requestedGrams: order.grams, offers: toPriceOffers(offers) });
  return { result, ms: performance.now() - started };
}

async function buyFromCrawlerOutput(plantId: string, order: Order, reader: CatalogReader) {
  const started = performance.now();
  const offers = (await fetchPlantOffers(plantId, {}, reader)).filter((offer) => matches(offer, order));
  const result = calculateCheapestPurchase({ requestedGrams: order.grams, offers: toPriceOffers(offers) });
  return { result, ms: performance.now() - started };
}

async function sample(plantId: string, order: Order, path: "url" | "output"): Promise<number[]> {
  const samples: number[] = [];
  for (let i = 0; i < SAMPLES; i += 1) {
    const reader = htmlReader();
    const timed = path === "url"
      ? await buyFromFilteredUrl(plantId, order, reader)
      : await buyFromCrawlerOutput(plantId, order, reader);
    samples.push(timed.ms);
  }
  return samples;
}

function filtersOf(order: Order): OfferFilters {
  return { form: order.form, origin: order.origin };
}

function matches(offer: CatalogOffer, order: Order): boolean {
  if (order.form && offer.form !== order.form) return false;
  if (order.origin && offer.origin !== order.origin) return false;
  return true;
}

function median(samples: number[]): number {
  const sorted = [...samples].sort((left, right) => left - right);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function htmlReader(): CatalogReader {
  return {
    fetchPage: (url) => render(url),
    loadOfferMap: () => DEFAULT_OFFER_MAP,
    saveOfferMap: () => {
      throw new Error("map should not be saved");
    },
    locateOfferFields: async () => {
      throw new Error("model should not be called");
    },
  };
}

type RenderedCatalog = { plants: unknown[]; offers: unknown[] };

async function render(url: string): Promise<string> {
  const { renderPage } = (await import("../../../supplier-site/pages.mjs")) as {
    renderPage: (path: string, params: URLSearchParams, data: RenderedCatalog) => { status: number; html: string };
  };
  const parsed = new URL(url);
  const path = parsed.pathname.replace(/\/+$/, "") || "/";
  const page = renderPage(path, parsed.searchParams, await catalog);
  if (page.status !== 200) throw new Error(`catalog page status ${page.status} for ${catalogUrl(path)}`);
  return page.html;
}

async function loadRenderedCatalog(): Promise<RenderedCatalog> {
  const { loadCatalog } = (await import("../../../supplier-site/catalog.mjs")) as {
    loadCatalog: () => Promise<RenderedCatalog>;
  };
  return loadCatalog();
}
