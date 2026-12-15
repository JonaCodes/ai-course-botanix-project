import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import test from "node:test";
import { CatalogReadError, fetchPlantOffers, searchPlants, toPriceOffers, type CatalogReader } from "../lib/catalog.ts";
import { locateOfferFields } from "../lib/locate-fields.ts";
import { calculateCheapestPurchase } from "../lib/price-calculator.ts";
import { DEFAULT_OFFER_MAP, DEFAULT_PLANT_MAP, type OfferFieldMap, type PlantFieldMap } from "../lib/page-fields.ts";

type PurchaseLine = { supplier: string; grams: number; lineUsd: number };

type ExpectedPurchase =
  | { feasible: true; totalUsd: number; lines: PurchaseLine[] }
  | { feasible: false; availableGrams: number };

type Order = {
  ask: string;
  plant: string;
  plantId: string;
  grams: number;
  form?: string;
  origin?: string;
  expected: ExpectedPurchase;
};

const orders: Order[] = [
  {
    ask: "2 kg dry gotu kola from France",
    plant: "gotu kola",
    plantId: "centella",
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
    plantId: "centella",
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
    plantId: "chamomile",
    grams: 1000,
    form: "Dry",
    origin: "France",
    expected: { feasible: false, availableGrams: 500 },
  },
  {
    ask: "200 g of chamomile",
    plant: "chamomile",
    plantId: "chamomile",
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
    plantId: "sage",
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
    plantId: "sage",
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
    plantId: "peppermint",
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
    plantId: "lemon-balm",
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
    plantId: "calendula",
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
    plantId: "holy-basil",
    grams: 1000,
    origin: "India",
    expected: {
      feasible: true,
      totalUsd: 9.5,
      lines: [{ supplier: "Kaveri Herb Co.", grams: 1000, lineUsd: 9.5 }],
    },
  },
];

const sites = [
  { name: "Field & Petal", port: "4173" },
  { name: "Herb desk", port: "4174" },
];

test("run 1 reads the original site then the new site; run 2 reads the new site again", { timeout: 300_000 }, async () => {
  const maps = new Map<string, OfferFieldMap>(sites.map((site) => [site.port, { ...DEFAULT_OFFER_MAP }]));
  const plantMaps = new Map<string, PlantFieldMap>(sites.map((site) => [site.port, { ...DEFAULT_PLANT_MAP }]));
  const runs = [
    { run: 1, site: sites[0] },
    { run: 1, site: sites[1] },
    { run: 2, site: sites[1] },
  ];

  for (const { run, site } of runs) {
    for (const order of orders) {
      const started = performance.now();
      const outcome = await purchase(order, site.port, maps, plantMaps);
      const ms = performance.now() - started;
      const matched = outcome.purchase !== undefined && samePurchase(outcome.purchase, order.expected);
      const result = matched ? describe(order.expected) : outcome.purchase ? describe(outcome.purchase) : outcome.reason;
      console.log([`run ${run}`, site.name, order.ask, `${ms.toFixed(0)} ms`, result].join(" | "));
      if (site.port === "4173") assert.equal(matched, true, outcome.reason);
    }
  }
});

async function purchase(order: Order, port: string, maps: Map<string, OfferFieldMap>, plantMaps: Map<string, PlantFieldMap>) {
  const reader = liveReader(port, maps, plantMaps);
  const url = filteredUrl(port, order);
  try {
    const plants = await searchPlants(order.plant, reader);
    if (plants.length !== 1) return { url, reason: `Search found ${plants.length} plants.` };
    const offers = await fetchPlantOffers(plants[0].id, { form: order.form, origin: order.origin }, reader);
    const result = calculateCheapestPurchase({ requestedGrams: order.grams, offers: toPriceOffers(offers) });
    return { url, purchase: quoteOf(result) };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Purchase failed.";
    if (!(error instanceof CatalogReadError)) return { url, reason };
    try {
      const offers = await fetchPlantOffers(order.plantId, { form: order.form, origin: order.origin }, reader);
      const result = calculateCheapestPurchase({ requestedGrams: order.grams, offers: toPriceOffers(offers) });
      return { url, purchase: quoteOf(result), reason: `Search failed (${reason}), then the filtered offer URL was read.` };
    } catch (offerError) {
      const offerReason = offerError instanceof Error ? offerError.message : "Offer page failed.";
      return { url, reason: `${reason} Offer page: ${offerReason}` };
    }
  }
}

function quoteOf(result: ReturnType<typeof calculateCheapestPurchase>): ExpectedPurchase {
  if (!result.feasible) return { feasible: false, availableGrams: result.availableGrams };
  return {
    feasible: true,
    totalUsd: result.totalUsd,
    lines: result.lines.map(({ supplier, grams, lineUsd }) => ({ supplier, grams, lineUsd })),
  };
}

function samePurchase(actual: ExpectedPurchase, expected: ExpectedPurchase): boolean {
  return JSON.stringify(actual) === JSON.stringify(expected);
}

function describe(purchase: ExpectedPurchase): string {
  if (!purchase.feasible) return `No purchase. ${purchase.availableGrams} g available.`;
  const lines = purchase.lines.map((line) => `${line.supplier} ${line.grams} g for $${line.lineUsd}`).join("; ");
  return `${lines}. Total $${purchase.totalUsd}.`;
}

function filteredUrl(port: string, order: Order): string {
  const url = new URL(`http://127.0.0.1:${port}/botanicals/${order.plantId}`);
  if (order.form) url.searchParams.set("form", order.form);
  if (order.origin) url.searchParams.set("origin", order.origin);
  return url.href;
}

function liveReader(port: string, maps: Map<string, OfferFieldMap>, plantMaps: Map<string, PlantFieldMap>): CatalogReader {
  return {
    fetchPage: async (url) => {
      const target = new URL(url);
      target.port = port;
      const response = await fetch(target);
      if (!response.ok) throw new CatalogReadError(`Cannot read catalog page (${response.status}).`);
      return response.text();
    },
    loadOfferMap: () => maps.get(port) ?? { ...DEFAULT_OFFER_MAP },
    saveOfferMap: (map) => {
      maps.set(port, map);
    },
    loadPlantMap: () => plantMaps.get(port) ?? { ...DEFAULT_PLANT_MAP },
    savePlantMap: (map) => {
      plantMaps.set(port, map);
    },
    locateOfferFields: (html, current) => Promise.race([
      locateOfferFields(html, current),
      rejectAfter(45_000),
    ]),
  };
}

function rejectAfter(ms: number): Promise<OfferFieldMap> {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error("model timed out")), ms);
  });
}
