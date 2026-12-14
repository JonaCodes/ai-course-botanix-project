import { CATALOG_BASE_URL, CENTS_PER_USD } from "../consts.ts";
import type { CatalogOffer, CatalogPlant, Offer, OfferFilters } from "../interfaces.ts";

/*
 * Catalog reading for the pricing agent. STUBS: teammates fill in the functions
 * marked TODO. Each one throws until it is written, so nothing returns fake data.
 *
 * The catalog is the local Field & Petal site (agent/supplier-site, start it with
 * the repo's dev script). Useful pages:
 * - `/?q=<text>` searches plants by common and botanical name (e.g. "centella" or "gotu kola").
 * - `/botanicals/<plantId>?form=<form>&origin=<origin>` lists the offers for one plant,
 *   filtered by form and origin. Leave a filter out for "any".
 * - `/offers/<offerId>` shows one offer.
 *
 * On a plant page each offer is an `li` in `ul.offer-list`. The supplier name is the `h3`,
 * "<form> · <origin>" is the `p.muted` under it, and `div.quote-line` carries the numbers
 * the quote uses: `data-stock` (grams), `data-price` (cents) and `data-unit` (grams the price buys).
 */

export class NotImplementedError extends Error {
  constructor(what: string) {
    super(`${what} is not implemented yet. See agent/agents/pricing-agent/README.md.`);
    this.name = "NotImplementedError";
  }
}

/** Builds a catalog URL, e.g. catalogUrl("/botanicals/centella", { form: "Dry" }). Empty values are left out. */
export function catalogUrl(path: string, params: Record<string, string | undefined> = {}): string {
  const url = new URL(path, CATALOG_BASE_URL);
  for (const [key, value] of Object.entries(params)) if (value) url.searchParams.set(key, value);
  return url.href;
}

/**
 * Finds the plants that match a name (common or botanical).
 *
 * TODO (teammates): fetch `catalogUrl("/", { q: query })`, read the plant cards from the
 * HTML and return one CatalogPlant per match. Return [] when nothing matches.
 */
export async function searchPlants(query: string): Promise<CatalogPlant[]> {
  void query;
  throw new NotImplementedError("searchPlants");
}

/**
 * Reads the offers for one plant that match the filters.
 *
 * TODO (teammates): fetch `catalogUrl(`/botanicals/${plantId}`, { form, origin })`, read every
 * offer row (see the page structure at the top of this file) and return them. Return [] when the
 * page says "No matching offers.".
 */
export async function fetchPlantOffers(plantId: string, filters: OfferFilters = {}): Promise<CatalogOffer[]> {
  void plantId;
  void filters;
  throw new NotImplementedError("fetchPlantOffers");
}

/** Converts catalog offers to the price calculator's `Offer` input. Already implemented. */
export function toPriceOffers(catalogOffers: CatalogOffer[]): Offer[] {
  return catalogOffers.map(offer => ({
    supplier: offer.supplier,
    stockGrams: offer.stockGrams,
    priceUsd: offer.priceCents / CENTS_PER_USD,
    perGrams: offer.perGrams,
  }));
}
