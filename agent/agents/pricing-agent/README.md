# Pricing agent: price calculator

Finds the cheapest way to buy an exact quantity of a plant from Field & Petal supplier offers, and returns the purchase lines as proof.

The price calculator is a **library method, not an agent tool**. The agent's tool, `find_cheapest_offers`, reads the matching offers from the HTML catalog and calls `calculateCheapestPurchase` with them. The model should never do price arithmetic itself: it gets the calculator's result from that tool and reports it.

The tool's flow is written, but the catalog reading is a stub for teammates to fill in. See [For teammates: what to implement](#for-teammates-what-to-implement).

## Folder layout

| File | What it holds |
| --- | --- |
| `interfaces.ts` | All interfaces: `Offer`, `PriceRequest`, `PurchaseLine`, `PriceResult`, `CatalogPlant`, `OfferFilters`, `CatalogOffer` |
| `lib/price-calculator.ts` | `calculateCheapestPurchase`, `discountPercent` and `lineCents` |
| `lib/catalog.ts` | Catalog reading: `searchPlants` and `fetchPlantOffers` (**stubs**), `toPriceOffers` and `catalogUrl` (done) |
| `tools/find_cheapest_offers.ts` | The agent's tool: search the plant, read its offers, call the calculator (**stub**: works once `lib/catalog.ts` is filled in) |
| `consts.ts` | Constants: default purchase step, discount tier, discount cap, cents per dollar, catalog URL |
| `test/price-calculator.test.ts` | Calculator tests, including the 2 kg dry centella case and a brute-force comparison |
| `test/catalog.test.ts` | Catalog helper tests, and a placeholder test that the stubs throw |
| `agent.ts` | Agent definition (model selection). The framework picks up tools from `tools/` by file name. |

## How to use it

```ts
import type { Offer } from "../pricing-agent/interfaces.ts";
import { calculateCheapestPurchase } from "../pricing-agent/lib/price-calculator.ts";

// Offers that already match the plant, form and origin, read from the catalog.
const offers: Offer[] = [
  { supplier: "Alder Creek Botanicals", stockGrams: 1000, priceUsd: 4, perGrams: 100 },  // "$4.00 / 100 g", 1 kg in stock
  { supplier: "Juniper & Row", stockGrams: 1500, priceUsd: 10, perGrams: 1000 },         // "$10.00 / 1 kg", 1.5 kg in stock
  { supplier: "Stone Mill Botanicals", stockGrams: 1000, priceUsd: 10, perGrams: 500 },  // "$10.00 / 500 g", 1 kg in stock
];

const result = calculateCheapestPurchase({ requestedGrams: 2000, offers });
if (result.feasible) {
  // result.totalUsd === 23.85
  // result.lines: Juniper & Row 1500 g $14.25 (5% off) + Stone Mill Botanicals 500 g $9.60 (4% off)
} else {
  // result.availableGrams, result.reason
}
```

Return the whole result from your tool to the model. The `lines` are the proof the brief asks for.

### Input: `PriceRequest`

All the interfaces below are in `interfaces.ts`.

| Field | Type | Meaning |
| --- | --- | --- |
| `requestedGrams` | whole number | Total grams to buy, exactly (2 kg = 2000). Must be a multiple of `stepGrams`. |
| `offers` | `Offer[]` | At least one offer, already filtered to the right plant, form and origin. Each supplier at most once. |
| `stepGrams` | whole number, optional | Purchase step. Defaults to `DEFAULT_PURCHASE_STEP_GRAMS` (100). Set it only for plants sold in smaller units. |

### `Offer`

| Field | Type | Meaning |
| --- | --- | --- |
| `supplier` | string | Supplier name as shown in the catalog. |
| `stockGrams` | whole number | Grams in stock. Any remainder that isn't a whole step is ignored. |
| `priceUsd` | number | List price in USD for `perGrams` grams, before discount ("$10.00 / 1 kg" is 10). |
| `perGrams` | whole number | Grams that `priceUsd` buys ("$10.00 / 1 kg" is 1000). |

### Output: `PriceResult`

Check `feasible` first.

- `feasible: true` gives `totalUsd`, `totalGrams`, `stepGrams` and `lines`. Each line has `supplier`, `grams`, `basePriceUsd`, `perGrams`, `undiscountedUsd`, `discountPercent` and `lineUsd`. Only suppliers you buy from appear.
- `feasible: false` means the offers don't have enough stock together. It gives `availableGrams` and a `reason`.

### Errors

The method throws a `RangeError` or `Error` with a clear message when the input is invalid: a gram amount that isn't a whole number, `requestedGrams` not a multiple of `stepGrams`, no offers, a negative price, `perGrams` of 0 or a repeated supplier. Not having enough stock is not an error; it returns `feasible: false`.

## For teammates: what to implement

Fill in the two stubs in `lib/catalog.ts`. Their return types (`CatalogPlant`, `CatalogOffer`) are in `interfaces.ts`. Each one throws `NotImplementedError` until it's written, so nothing returns fake data.

1. **`searchPlants(query): Promise<CatalogPlant[]>`**
   Fetch `catalogUrl("/", { q: query })`. The search matches common and botanical names, so "centella" and "gotu kola" find the same plant. Return `{ id, name, botanical }` for each plant card; `id` is the part after `/botanicals/` in its link. Return `[]` when nothing matches.
2. **`fetchPlantOffers(plantId, { form, origin }): Promise<CatalogOffer[]>`**
   Fetch `catalogUrl(`/botanicals/${plantId}`, { form, origin })`. Each offer is an `li` in `ul.offer-list`:
   - `h3`: supplier name
   - `p.muted` under it: `"<form> · <origin>"`
   - `a.offer-row` link: `/offers/<offerId>`
   - `div.quote-line`: `data-stock` (grams in stock), `data-price` (price in **cents**) and `data-unit` (grams the price buys)

   Reading the `data-*` attributes is easier and safer than parsing "$10.00 / kg". Return `[]` when the page says "No matching offers.".

Already done for you:
- `toPriceOffers` converts `CatalogOffer[]` to the calculator's `Offer[]` (cents to dollars).
- `tools/find_cheapest_offers.ts` chains search, offers and the calculator. Open questions are marked `TODO` there, for example what to do when the search finds several plants. The calculator rejects the same supplier twice, so decide what to do if one supplier has two matching offers.

When the stubs work, replace the placeholder test in `test/catalog.test.ts` with real tests, for example against the running catalog.

The catalog server must be running for the tool to work (`agent/supplier-site/server.mjs`, port 4173; the URL is `CATALOG_BASE_URL` in `consts.ts`).

## Pricing rules

From the catalog's quote page (`supplier-site/pages.mjs`), implemented in `supplier-site/public/quote.js`:

> Build a quote in 100 g steps. For each supplier, the first 100 g is full price. Each extra 100 g takes another 1% off that supplier's entire line, up to 5%.

- A line of `grams` gets `min(5, floor(grams / 100) - 1)` percent off, never below 0. So 100 g is 0%, 200 g is 1%, 500 g is 4% and 600 g or more is 5%.
- Only full 100 g tiers count, even with a smaller `stepGrams` (150 g gets 0%).
- Each line is priced as `round(priceCents × grams × (100 − discount) / (perGrams × 100))` cents, exactly as `quote.js` does, and the total is the sum of the rounded lines.
- A line can't exceed the offer's stock.

## Algorithm

A multiple-choice min-cost knapsack, solved with dynamic programming over step units (20 units for 2 kg in 100 g steps). Each offer is a group, and we choose exactly one quantity from each (0 allowed) so that the total is exactly `requestedGrams` at the lowest cost. Ties go to the option with fewer suppliers. It runs in O(offers × units²), which is instant for catalog sizes. A greedy "cheapest per gram first" approach is not enough, because the discount depends on how much you buy from each supplier.

## Tests

From `agent/` with Node 24 or newer:

```sh
npm test
```

Or only this folder's tests:

```sh
node --test agents/pricing-agent/test/*.test.ts
```

The calculator tests cover the brief's example (2 kg dry centella from France = $23.85), the discount rule, line rounding, not enough stock, smaller steps, invalid input and a brute-force comparison over random catalogs.
