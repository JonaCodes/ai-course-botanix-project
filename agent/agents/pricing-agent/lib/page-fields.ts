import type { CatalogOffer, CatalogPlant } from "../interfaces.ts";

/** Where the offer fields sit on the page. Values are tag, class, and attribute names, never prices. */
export type OfferFieldMap = {
  listClass: string;
  blockTag: string;
  offerHrefMarker: string;
  supplierTag: string;
  metaClass: string;
  quoteClass: string;
  stockAttr: string;
  priceAttr: string;
  unitAttr: string;
};

/** Where a plant card sits on the search page. */
export type PlantFieldMap = {
  cardClass: string;
  nameTag: string;
  botanicalTag: string;
};

export const DEFAULT_OFFER_MAP: OfferFieldMap = {
  listClass: "offer-list",
  blockTag: "li",
  offerHrefMarker: "/offers/",
  supplierTag: "h3",
  metaClass: "muted",
  quoteClass: "quote-line",
  stockAttr: "data-stock",
  priceAttr: "data-price",
  unitAttr: "data-unit",
};

export const DEFAULT_PLANT_MAP: PlantFieldMap = {
  cardClass: "plant-card",
  nameTag: "h3",
  botanicalTag: "i",
};

const OFFER_MAP_KEYS = Object.keys(DEFAULT_OFFER_MAP) as (keyof OfferFieldMap)[];
const TAGS = ["a", "article", "div", "h1", "h2", "h3", "i", "li", "output", "p", "section", "span", "ul"];

export type OfferRead =
  | { kind: "ok"; offers: CatalogOffer[] }
  | { kind: "empty" }
  | { kind: "duplicate" }
  | { kind: "broken" };

export type PlantRead =
  | { kind: "ok"; plants: CatalogPlant[] }
  | { kind: "broken" };

const EMPTY_OFFERS = "No matching offers.";

export function readOffers(html: string, map: OfferFieldMap): OfferRead {
  const list = findByClass(html, map.listClass)[0];
  if (!list) {
    return html.includes(EMPTY_OFFERS) ? { kind: "empty" } : { kind: "broken" };
  }
  const rows = findElements(list, map.blockTag);
  if (rows.length === 0) {
    return html.includes(EMPTY_OFFERS) ? { kind: "empty" } : { kind: "broken" };
  }

  const offers: CatalogOffer[] = [];
  for (const row of rows) {
    const offer = readOfferRow(row, map);
    if (!offer) return { kind: "broken" };
    offers.push(offer);
  }
  const suppliers = new Set(offers.map((offer) => offer.supplier));
  if (suppliers.size !== offers.length) return { kind: "duplicate" };
  return { kind: "ok", offers };
}

export function readPlants(html: string, map: PlantFieldMap = DEFAULT_PLANT_MAP): PlantRead {
  const cards = findByClass(html, map.cardClass);
  if (cards.length === 0) {
    return /\b0 results?\b/.test(html) ? { kind: "ok", plants: [] } : { kind: "broken" };
  }

  const plants: CatalogPlant[] = [];
  const seen = new Set<string>();
  for (const card of cards) {
    const plant = readPlantCard(card, map);
    if (!plant) return { kind: "broken" };
    if (seen.has(plant.id)) continue;
    seen.add(plant.id);
    plants.push(plant);
  }
  return { kind: "ok", plants };
}

/** Accept a model reply only when every value is a location name. A digit means the model typed data. */
export function parseOfferFieldMap(text: string): OfferFieldMap {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("Field map is not JSON.");
  const value: unknown = JSON.parse(text.slice(start, end + 1));
  if (!value || typeof value !== "object") throw new Error("Field map is not an object.");
  const record = value as Record<string, unknown>;
  const map = {} as OfferFieldMap;
  for (const key of OFFER_MAP_KEYS) {
    const raw = record[key];
    if (typeof raw !== "string" || !isLocation(key, raw)) {
      throw new Error(`Field map has no usable ${key}.`);
    }
    map[key] = raw;
  }
  return map;
}

const PLANT_MAP_KEYS = Object.keys(DEFAULT_PLANT_MAP) as (keyof PlantFieldMap)[];

/** Accept plant-card locations only. A digit in a class or tag is rejected, except a heading such as h2. */
export function parsePlantFieldMap(text: string): PlantFieldMap {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("Plant field map is not JSON.");
  const value: unknown = JSON.parse(text.slice(start, end + 1));
  if (!value || typeof value !== "object") throw new Error("Plant field map is not an object.");
  const record = value as Record<string, unknown>;
  const map = {} as PlantFieldMap;
  for (const key of PLANT_MAP_KEYS) {
    const raw = record[key];
    if (typeof raw !== "string" || !isPlantLocation(key, raw)) {
      throw new Error(`Plant field map has no usable ${key}.`);
    }
    map[key] = raw;
  }
  return map;
}

function readOfferRow(row: string, map: OfferFieldMap): CatalogOffer | undefined {
  const supplierElement = findElements(row, map.supplierTag)[0];
  const supplier = supplierElement ? textContent(supplierElement) : "";
  const meta = findByClass(row, map.metaClass)
    .map(textContent)
    .find((text) => text.includes("\u00b7"));
  const parts = meta?.split("\u00b7").map((part) => part.trim()) ?? [];
  const quote = quoteElement(row, map);
  const opening = quote?.match(/^<[^>]+>/)?.[0] ?? "";
  const href = firstHref(row, map.offerHrefMarker);
  const offerId = href?.match(/\/offers\/([^/?#]+)/)?.[1];
  const stockGrams = wholeNumber(attr(opening, map.stockAttr), 0);
  const priceCents = wholeNumber(attr(opening, map.priceAttr), 0);
  const perGrams = wholeNumber(attr(opening, map.unitAttr), 1);
  if (!supplier || parts.length !== 2 || !parts[0] || !parts[1] || !offerId) return undefined;
  if (stockGrams === undefined || priceCents === undefined || perGrams === undefined) return undefined;
  if (!opening.includes(`${map.stockAttr}="${stockGrams}"`) && !opening.includes(`${map.stockAttr}='${stockGrams}'`)) return undefined;
  if (!opening.includes(`${map.priceAttr}="${priceCents}"`) && !opening.includes(`${map.priceAttr}='${priceCents}'`)) return undefined;
  if (!opening.includes(`${map.unitAttr}="${perGrams}"`) && !opening.includes(`${map.unitAttr}='${perGrams}'`)) return undefined;
  if (!decodeHtml(row).includes(supplier)) return undefined;
  return {
    offerId,
    supplier,
    form: parts[0],
    origin: parts[1],
    stockGrams,
    priceCents,
    perGrams,
  };
}

function readPlantCard(card: string, map: PlantFieldMap): CatalogPlant | undefined {
  const links = [...card.matchAll(/href="([^"]*\/botanicals\/[^"]*)"/g)];
  if (links.length !== 1) return undefined;
  const href = decodeHtml(links[0][1]);
  const id = href.match(/\/botanicals\/([^/?#]+)/)?.[1];
  const name = namedText(card, map.nameTag);
  const botanical = namedText(card, map.botanicalTag);
  if (!id || !name || !botanical) return undefined;
  if (!decodeHtml(card).includes(name) || !decodeHtml(card).includes(botanical)) return undefined;
  return { id, name, botanical };
}

function quoteElement(row: string, map: OfferFieldMap): string | undefined {
  const named = findByClass(row, map.quoteClass).find((element) => hasQuoteAttributes(element, map));
  if (named) return named;
  return TAGS.flatMap((tag) => findElements(row, tag)).find((element) => hasQuoteAttributes(element, map));
}

function hasQuoteAttributes(element: string, map: OfferFieldMap): boolean {
  const opening = element.match(/^<[^>]+>/)?.[0] ?? "";
  return Boolean(attr(opening, map.stockAttr) && attr(opening, map.priceAttr) && attr(opening, map.unitAttr));
}

function namedText(container: string, tagOrClass: string): string {
  const byTag = /^[a-z][a-z0-9]*$/i.test(tagOrClass) ? findElements(container, tagOrClass)[0] : undefined;
  if (byTag) return textContent(byTag);
  const byClass = findByClass(container, tagOrClass)[0];
  return byClass ? textContent(byClass) : "";
}

function isPlantLocation(key: keyof PlantFieldMap, value: string): boolean {
  if (value.length < 1 || value.length > 40) return false;
  if (key === "nameTag" || key === "botanicalTag") return /^[a-z][a-z0-9]*$/i.test(value);
  return !/\d/.test(value) && /^[a-zA-Z][a-zA-Z0-9_.:/-]*$/.test(value);
}

function isLocation(key: keyof OfferFieldMap, value: string): boolean {
  if (value.length < 1 || value.length > 40) return false;
  if (key === "blockTag" || key === "supplierTag") return /^[a-z][a-z0-9]*$/i.test(value);
  if (/\d/.test(value)) return false;
  if (key === "offerHrefMarker") return value.startsWith("/") && /^[a-zA-Z0-9_.:/-]+$/.test(value);
  return /^[a-zA-Z][a-zA-Z0-9_.:/-]*$/.test(value);
}

function wholeNumber(value: string | undefined, minimum: number): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < minimum) return undefined;
  return number;
}

function findByClass(html: string, className: string): string[] {
  return TAGS.flatMap((tag) => findElements(html, tag, className));
}

function findElements(html: string, tag: string, className?: string): string[] {
  const elements: string[] = [];
  const open = new RegExp(`<${escapeRegExp(tag)}(\\s[^>]*)?>`, "gi");
  let match: RegExpExecArray | null;
  while ((match = open.exec(html))) {
    const attrs = match[1] ?? "";
    if (className && !classAttrHas(attrs, className)) continue;
    const end = closeIndex(html, tag, match.index + match[0].length);
    if (end < 0) continue;
    elements.push(html.slice(match.index, end));
    open.lastIndex = end;
  }
  return elements;
}

function closeIndex(html: string, tag: string, from: number): number {
  const tags = new RegExp(`<(/?)${escapeRegExp(tag)}(\\s[^>]*)?>`, "gi");
  tags.lastIndex = from;
  let depth = 1;
  let match: RegExpExecArray | null;
  while ((match = tags.exec(html))) {
    depth += match[1] === "/" ? -1 : 1;
    if (depth === 0) return match.index + match[0].length;
  }
  return -1;
}

function classAttrHas(attrs: string, className: string): boolean {
  const value = attr(attrs, "class");
  return value?.split(/\s+/).includes(className) ?? false;
}

function attr(tag: string, name: string): string | undefined {
  const match = tag.match(new RegExp(`\\b${escapeRegExp(name)}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"));
  return match?.[2] ?? match?.[3];
}

function firstHref(html: string, marker: string): string | undefined {
  const hrefs = html.matchAll(/href="([^"]+)"/g);
  for (const match of hrefs) {
    const href = decodeHtml(match[1]);
    if (href.includes(marker)) return href;
  }
  return undefined;
}

function textContent(elementHtml: string): string {
  return decodeHtml(elementHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&middot;/g, "\u00b7");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
