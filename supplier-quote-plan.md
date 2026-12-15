# Dynamic crawler plan

Work stays on `dev-tal-shnitzer`. Eliad's calculator is now on `origin/main`, in `agent/agents/pricing-agent`. Do not reimplement `calculateCheapestPurchase`. The crawler fills the two stubs in `lib/catalog.ts`: `searchPlants` and `fetchPlantOffers`. `catalogUrl` and `toPriceOffers` are already written.

The pricing-agent files are on this branch. The crawler is `searchPlants` and `fetchPlantOffers` in `lib/catalog.ts`. `catalogUrl` and `toPriceOffers` were already written.

The sample proof case is 2 kg of dry centella from France: $23.85, Juniper & Row 1.5 kg at $14.25 plus Stone Mill Botanicals 500 g at $9.60.

## What the calculator requires

`calculateCheapestPurchase` does not read HTML. It takes `requestedGrams` from the question and an `offers` array. Each offer is:

| Field | Source on the page | Rule |
|---|---|---|
| `supplier` | supplier element in the offer row | Exact visible name. Unique in one request. |
| `stockGrams` | stock attribute on the quote element | Whole number, 0 or more. |
| `priceUsd` | price attribute, cents, divided by 100 | 0 or more. Not the printed "$ / kg" string. |
| `perGrams` | unit attribute | Whole number, at least 1. Grams that `priceUsd` buys. |
| `stepGrams` | the offer's own purchase step | Whole number, at least 1. Grams that can be added or removed from this supplier. This catalog uses 100 for every offer. A later supplier or product can differ. |

`toPriceOffers` already converts a `CatalogOffer` into that shape. The crawler returns `CatalogOffer`:

- `offerId` from `/offers/<id>`
- `supplier`, `form`, `origin`
- `stockGrams`, `priceCents`, `perGrams`

`requestedGrams` is not a crawler field. The agent that reads the user question supplies it, for example 2000 for “2 kg”. That value sits beside the offer list when the calculator runs. The crawler never sets it.

`stepGrams` is on each offer, not one value for the whole purchase. Eliad's current offer object has no per-offer step. His calculator uses one `stepGrams` for every supplier, and 100 when that value is left out. The crawler still records each offer's own step. The calculator has to read that field from the offer before a supplier with a different step can be priced correctly.

The discount (100 g tiers, 1% per extra tier, cap 5%) stays in the calculator, not in the crawled row.

## Connection

The crawler’s other inputs are the base catalog URL and a catalog URL with query params. The calculator’s other input is `requestedGrams`. Its output is the supplier lines and the total, or a short-stock result. The shared `stepGrams` on Eliad’s purchase is the existing calculator input. The planned connection puts `stepGrams` on each offer instead.

A merge connects only if the crawled row uses Eliad's names: `offerId`, `supplier`, `form`, `origin`, `stockGrams`, `priceCents`, `perGrams`. His conversion copies `supplier`, `stockGrams`, and `perGrams` unchanged, turns `priceCents` into `priceUsd` by dividing by 100, and drops `offerId`, `form`, and `origin`. The purchase then has `requestedGrams`, that `offers` list, and one optional `stepGrams` for every supplier. A `stepGrams` field on each offer is not in his code, so it is dropped on merge and does not change the price.

| Field | On the crawled row | On the calculator input | Merge |
|---|---|---|---|
| `supplier` | yes | yes, same name | match |
| `stockGrams` | yes | yes, same name | match |
| `perGrams` | yes | yes, same name | match |
| `priceCents` | yes | no | becomes `priceUsd` after dividing by 100 |
| `priceUsd` | no | yes | created from `priceCents` |
| `offerId` | yes | no | dropped |
| `form` | yes | no | dropped |
| `origin` | yes | no | dropped |
| `requestedGrams` | no | yes, beside the offer list | not crawled |
| `stepGrams` once for the whole purchase | no | yes, optional, beside the offer list | not crawled; 100 when omitted |
| `stepGrams` on each offer | planned | no | no match |

```mermaid
flowchart LR
  baseUrl[Base catalog URL]
  filteredUrl[Catalog URL with query params]
  crawler[Crawler]
  requested[requestedGrams]
  calculator[Calculator]
  result[Supplier lines and total]
  dropped["offerId, form, origin"]

  cSupplier[supplier]
  cStock[stockGrams]
  cCents[priceCents]
  cPer[perGrams]
  cStep[stepGrams]

  kSupplier[supplier]
  kStock[stockGrams]
  kPrice[priceUsd]
  kPer[perGrams]
  kStep[stepGrams]

  baseUrl --> crawler
  filteredUrl --> crawler
  crawler --> cSupplier --> kSupplier --> calculator
  crawler --> cStock --> kStock --> calculator
  crawler --> cCents -->|"divide by 100"| kPrice --> calculator
  crawler --> cPer --> kPer --> calculator
  crawler --> cStep --> kStep --> calculator
  crawler --> dropped
  requested --> calculator
  calculator --> result
```

## Overview

```mermaid
flowchart LR
  question[User question]

  subgraph product[Product]
    direction LR
    url[URL generator]
    crawler[Crawler]
    calc[Calculator]
  end

  site[Catalog site]
  ui[UI]

  question --> url --> crawler --> calc --> ui
  question -->|"grams"| calc
  crawler <-->|"URL / HTML"| site

  class site external
  classDef external stroke-dasharray: 5 5
```

Form and origin are query params on that catalog URL. They are not applied again after the crawler returns.

## Architecture

The product path starts at the user question. `find_cheapest_offers` receives `plant`, `form`, `origin`, and `requestedGrams`. `catalogUrl` turns the plant, form, and origin into a catalog URL. That URL is the crawler's input. The crawler requests it from the site and copies the HTML. `requestedGrams` goes to the calculator, not into the URL.

`searchPlants` requests `/?q=<plant>`. From the plant id on that page, `fetchPlantOffers` requests `/botanicals/<id>?form=<Form>&origin=<Origin>`. The site renders only the matching offers into that HTML. The crawler copies those rows. Nothing after the crawler filters them, and nothing turns the crawled list into a SQL query.

The site itself keeps its catalog in memory. `loadCatalog` reads `agent/data/plants.csv` once, applies the supplier rules, and serves HTML from that memory. There is no database and no SQL. That file is behind the site. It is not a step between the question and the crawler. Field & Petal (port 4173) and Herb desk (port 4174) are two HTML renderings of the same records.

Seeing that the HTML mapping changed is part of the crawler. Each crawl tries the saved field map first and copies the text. No model. The map no longer matches when a page that should list plants or offers does not yield a complete list. "0 results" and "No matching offers." stay empty lists. A layout change is not an empty catalog.

On that break the crawler asks for new locations only: `gemini-3.5-flash-lite` with the course `GEMINI_API_KEY`, then `chatgpt("gpt-6-luna-fast")` on the ChatGPT subscription if Gemini errors. The crawler still copies the numbers from the HTML. A location value that contains a price or a stock amount is rejected. The new map is saved only after it reads the page, and every later crawl of that site uses the saved map. If both model calls error, or the new locations still do not read the page, the crawler returns no offers and does not call the calculator.

Two maps are saved, in `agents/pricing-agent/field-map.json` when the agent is reading the live site:

- Plant cards: `cardClass`, `nameTag`, `botanicalTag`. Field & Petal starts as `plant-card`, `h3`, `i`.
- Offer rows: `listClass`, `blockTag`, `offerHrefMarker`, `supplierTag`, `metaClass`, `quoteClass`, `stockAttr`, `priceAttr`, `unitAttr`. Field & Petal starts as `offer-list`, `li`, `/offers/`, `h3`, `muted`, `quote-line`, `data-stock`, `data-price`, `data-unit`.

A plant map and an offer map are learned separately. A reply that does not read its page is not stored, so the next crawl tries the saved map again and can ask the model once more. After a map is stored, that crawl and the ones after it copy the new layout.

## Crawler

One function accepts either URL.

- Base URL `http://127.0.0.1:4173/` or `/?q=<text>`: read plant cards into `CatalogPlant` (`id`, `name`, `botanical`). The search page has no prices. Offers come from a later plant URL.
- Plant URL `/botanicals/<id>?form=<Form>&origin=<Origin>`: the site rendered only the matching offers into the HTML. Read those rows. Leave a param out for any value. Pass the query string through unchanged. Do not filter the copied rows afterward.

```mermaid
flowchart TD
  url[Catalog URL]
  page{Search page or plant page?}
  map[Copy with the saved field map]
  ok{Saved map reads a complete list?}
  out[Plant list or offer list]
  empty[Empty list from the page text]
  model[Model returns new locations only]
  read[Copy again with those locations]
  save[Save that map and keep using it]
  fail[Fail closed. Do not call the calculator]

  url --> page --> map --> ok
  ok -->|yes| out
  ok -->|page says no matches| empty
  ok -->|layout no longer matches| model --> read
  read -->|yes| save --> out
  read -->|no| fail
```

Search uses the plant map. A plant page uses the offer map. The three quote attributes have to sit on one element inside the same offer block as the supplier, and the copied supplier, form, and origin have to appear in that block. The attribute names come from the saved map. On Field & Petal they are `data-stock`, `data-price`, and `data-unit`. After a layout change they are whatever names the saved map recorded, such as Herb desk's `data-grams`, `data-cents`, and `data-pack`.

## Hazards

- The home page has no prices. Reading only `/` and stopping yields an empty offer list. Follow each plant link before parsing offers.
- The printed price is per pack (100 g, 500 g, or 1 kg). Parsing "$10 / kg" into `priceUsd` feeds the calculator the wrong rate. Copy the saved price and unit attributes.
- A model-typed price can be wrong and still look like a number. The model never writes `priceCents` or `stockGrams`.
- Two rows with the same supplier name make `calculateCheapestPurchase` throw. One offer per supplier. If the page repeats a name, fail that crawl.
- "No matching offers." is a real empty list. A broken page is not. Treat those as different results so a layout change is not reported as "nothing for sale."
- `form=dry` does not match `Dry`. Do not change the case of query params.
- `searchPlants` can return several plants. Return all of them. The existing tool already refuses to calculate until the user picks one. The crawler must not choose.
- The calculator ignores any discount column. If the page's quote sentence changes, crawled prices can be right and the total still wrong. Leave the discount in the calculator. Do not add a second discount in the crawler.
- A fact that only appears after clicking +100 g is not in the HTML. Fail closed instead of guessing the line total.

## Tests

Run against the local catalog, or against saved HTML from it. Replace Eliad's stub test that expects `NotImplementedError`.

- `searchPlants("centella")` and `searchPlants("gotu kola")` both return the plant id `centella`. An unknown name returns `[]`.
- `searchPlants` on `/?q=centella` returns one plant. The base URL with no query returns the seven catalog plants.
- `fetchPlantOffers("centella", { form: "Dry", origin: "France" })` converts through `toPriceOffers` to Juniper & Row (`stockGrams` 1500, `priceUsd` 10, `perGrams` 1000), Stone Mill Botanicals (1000, 10, 500), and Alder Creek Botanicals (1000, 4, 100). `calculateCheapestPurchase({ requestedGrams: 2000, offers })` then returns `totalUsd` 23.85.
- The same plant with no filters returns more offers than the France/Dry URL.
- A filter with no matches returns `[]` and does not throw.
- A fixture missing `data-price` fails closed and does not return a partial offer.
- A fixture with the same supplier twice fails closed.
- `catalogUrl` tests already cover the base search URL and a plant URL that drops an empty origin.
