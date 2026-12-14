import assert from "node:assert/strict";
import test from "node:test";
import { catalogUrl, fetchPlantOffers, NotImplementedError, searchPlants, toPriceOffers } from "../lib/catalog.ts";
import { calculateCheapestPurchase } from "../lib/price-calculator.ts";

test("catalog offers convert to price calculator offers", () => {
  const offers = toPriceOffers([
    { offerId: "a", supplier: "Juniper & Row", form: "Dry", origin: "France", stockGrams: 1500, priceCents: 1000, perGrams: 1000 },
    { offerId: "b", supplier: "Stone Mill Botanicals", form: "Dry", origin: "France", stockGrams: 1000, priceCents: 1000, perGrams: 500 },
    { offerId: "c", supplier: "Alder Creek Botanicals", form: "Dry", origin: "France", stockGrams: 1000, priceCents: 400, perGrams: 100 },
  ]);
  assert.deepEqual(offers[0], { supplier: "Juniper & Row", stockGrams: 1500, priceUsd: 10, perGrams: 1000 });
  const result = calculateCheapestPurchase({ requestedGrams: 2000, offers });
  assert.ok(result.feasible);
  assert.equal(result.totalUsd, 23.85);
});

test("catalogUrl builds search and filter URLs", () => {
  assert.equal(catalogUrl("/", { q: "gotu kola" }), "http://127.0.0.1:4173/?q=gotu+kola");
  assert.equal(
    catalogUrl("/botanicals/centella", { form: "Dry", origin: undefined }),
    "http://127.0.0.1:4173/botanicals/centella?form=Dry",
  );
});

// This test fails once the stubs are written: replace it with real tests (e.g. against the running catalog) then.
test("catalog stubs throw until they are written", async () => {
  await assert.rejects(searchPlants("centella"), NotImplementedError);
  await assert.rejects(fetchPlantOffers("centella"), NotImplementedError);
});
