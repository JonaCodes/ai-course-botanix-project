/*
 * All interfaces and types of the pricing agent.
 * - Price calculator: Offer, PriceRequest, PurchaseLine, PriceResult (lib/price-calculator.ts).
 * - Catalog reading: CatalogPlant, OfferFilters, CatalogOffer (lib/catalog.ts).
 */

// ---- Price calculator ----

/** One supplier's offer for the plant, as read from the catalog. */
export interface Offer {
  /** Supplier name as shown on the offer, e.g. "Juniper & Row". Must be unique within one request. */
  supplier: string;
  /** Grams in stock for this offer (whole number, 0 or more). Only whole purchase steps can be bought; any remainder is ignored. */
  stockGrams: number;
  /** Base list price in USD for `perGrams` grams, before any discount, e.g. 10 for "$10.00 / 1 kg". */
  priceUsd: number;
  /** How many grams `priceUsd` buys (whole number, more than 0), e.g. 1000 for "$10.00 / 1 kg". */
  perGrams: number;
}

/** Input of `calculateCheapestPurchase`. */
export interface PriceRequest {
  /** Total grams to buy, exactly (2 kg = 2000). Must be a whole multiple of `stepGrams`. */
  requestedGrams: number;
  /** Offers that already match the plant, form and origin. At least one, each supplier at most once. */
  offers: Offer[];
  /** Purchase step in grams. Optional, defaults to DEFAULT_PURCHASE_STEP_GRAMS in consts.ts (100). Set it only for plants sold in smaller units. */
  stepGrams?: number;
}

/** One supplier to buy from in the cheapest combination. */
export interface PurchaseLine {
  supplier: string;
  /** Grams to buy from this supplier. */
  grams: number;
  /** The offer's base price in USD for `perGrams` grams. */
  basePriceUsd: number;
  perGrams: number;
  /** Line price before the discount, in USD. */
  undiscountedUsd: number;
  /** Discount on this line, 0 to MAX_DISCOUNT_PERCENT (consts.ts). */
  discountPercent: number;
  /** Line price after the discount, rounded to the cent, in USD. */
  lineUsd: number;
}

/** The cheapest combination that buys exactly the requested grams. */
export interface FeasiblePriceResult {
  feasible: true;
  requestedGrams: number;
  stepGrams: number;
  totalGrams: number;
  /** Sum of the lines' `lineUsd`. */
  totalUsd: number;
  /** Only suppliers to buy from, in the order of the request's offers. */
  lines: PurchaseLine[];
}

/** Returned when all the offers together don't have enough stock. */
export interface InfeasiblePriceResult {
  feasible: false;
  requestedGrams: number;
  stepGrams: number;
  /** Grams that can be bought across all offers, in whole steps. */
  availableGrams: number;
  reason: string;
}

/** Output of `calculateCheapestPurchase`. Check `feasible` first. */
export type PriceResult = FeasiblePriceResult | InfeasiblePriceResult;

// ---- Catalog reading ----

/** A plant found by the catalog search. */
export interface CatalogPlant {
  /** The id in the plant's URL, `/botanicals/<id>`. */
  id: string;
  /** Common name, e.g. "Centella". */
  name: string;
  /** Botanical name, e.g. "Centella asiatica". */
  botanical: string;
}

/** Filters for a plant's offers. Leave a field out to accept any value. */
export interface OfferFilters {
  /** Form as written in the catalog, e.g. "Dry". */
  form?: string;
  /** Country of origin as written in the catalog, e.g. "France". */
  origin?: string;
}

/** One offer as read from a plant page. */
export interface CatalogOffer {
  /** The id in the offer's URL, `/offers/<id>`. */
  offerId: string;
  supplier: string;
  form: string;
  origin: string;
  /** `data-stock` on the offer's quote line. */
  stockGrams: number;
  /** `data-price` on the offer's quote line, in cents. */
  priceCents: number;
  /** `data-unit` on the offer's quote line: grams that `priceCents` buys. */
  perGrams: number;
}
