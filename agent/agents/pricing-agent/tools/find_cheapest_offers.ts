import { defineTool } from "eve/tools";
import { z } from "zod";
import { DEFAULT_PURCHASE_STEP_GRAMS } from "../consts.ts";
import type { CatalogOffer, CatalogPlant } from "../interfaces.ts";
import { CatalogReadError, fetchPlantOffers, searchPlants, toPriceOffers } from "../lib/catalog.ts";
import { calculateCheapestPurchase } from "../lib/price-calculator.ts";

/*
 * The input uses zod because the model needs a JSON schema to call a tool. The price
 * calculator itself takes plain TypeScript interfaces (see lib/price-calculator.ts).
 * CatalogReadError means the page could not be quoted. The calculator is not called.
 */
export default defineTool({
  description:
    "Find the cheapest way to buy an exact quantity of a plant from the Field & Petal catalog. Give the plant name (common or botanical), the grams and, if the user said so, the form and origin. Returns the matching offers and the cheapest purchase, with one line per supplier (grams, base price, discount, line price) as proof. Report the result as is; never recalculate prices.",
  inputSchema: z.object({
    plant: z.string().min(1).describe("Plant name, common or botanical, e.g. \"centella\" or \"gotu kola\"."),
    requestedGrams: z.number().int().positive().describe("Exact grams to buy, e.g. 2000 for 2 kg."),
    form: z.string().optional().describe("Form as written in the catalog, e.g. \"Dry\". Omit for any form."),
    origin: z.string().optional().describe("Country of origin, e.g. \"France\". Omit for any origin."),
    stepGrams: z.number().int().positive().optional()
      .describe(`Purchase step in grams. Omit for ${DEFAULT_PURCHASE_STEP_GRAMS} g.`),
  }),
  async execute({ plant, requestedGrams, form, origin, stepGrams }) {
    let plants: CatalogPlant[];
    try {
      plants = await searchPlants(plant);
    } catch (error) {
      if (error instanceof CatalogReadError) return { found: false, reason: error.message };
      throw error;
    }
    if (plants.length === 0) return { found: false, reason: `No plant matches "${plant}".` };
    if (plants.length > 1) {
      return { found: false, reason: "Several plants match. Ask the user which one.", plants };
    }

    let catalogOffers: CatalogOffer[];
    try {
      catalogOffers = await fetchPlantOffers(plants[0].id, { form, origin });
    } catch (error) {
      if (error instanceof CatalogReadError) return { found: false, reason: error.message, plant: plants[0] };
      throw error;
    }
    if (catalogOffers.length === 0) {
      return { found: false, reason: "No offers match that form and origin.", plant: plants[0] };
    }

    // 3. Let the calculator pick the cheapest combination.
    const result = calculateCheapestPurchase({ requestedGrams, offers: toPriceOffers(catalogOffers), stepGrams });
    return { found: true, plant: plants[0], offers: catalogOffers, result };
  },
});
