import { defineTool } from "eve/tools";
import { z } from "zod";
import { DEFAULT_PURCHASE_STEP_GRAMS } from "../consts.ts";
import type { CatalogOffer, CatalogPlant } from "../interfaces.ts";
import { CatalogReadError, fetchPlantOffers, searchPlants, toPriceOffers } from "../lib/catalog.ts";
import { checkAgainstSite } from "../lib/check-against-site.ts";
import { listPlantNames } from "../lib/list-plant-names.ts";
import { calculateCheapestPurchase } from "../lib/price-calculator.ts";
import { toGrams } from "../lib/to-grams.ts";

/*
 * The input uses zod because the model needs a JSON schema to call a tool. The price
 * calculator itself takes plain TypeScript interfaces (see lib/price-calculator.ts).
 * CatalogReadError means the page could not be quoted. The calculator is not called.
 */
export default defineTool({
  description:
    "Find the cheapest way to buy an exact quantity of a plant from the Field & Petal catalog. Give the plant name (common or botanical), the amount and unit and, if the user said so, the form and origin. If a plant or origin is not found and one of the returned options is another name for the same thing, call again with that option. Otherwise tell the user the reason and ask, offering the options. Never pick an amount or a form for the user. Returns the matching offers and the cheapest purchase, with one line per supplier (grams, base price, discount, line price) as proof. Report the result as is; never recalculate prices.",
  inputSchema: z.object({
    plant: z.string().min(1).describe("Plant name in English, common or botanical. Translate it if needed, e.g. \"centella\" or \"gotu kola\"."),
    amount: z.number().positive().describe("Amount exactly as the user said it, e.g. 2 for 2 kg. Do not convert."),
    unit: z.enum(["g", "kg", "other"]).describe('Grams, kilos, or "other" for any other unit, e.g. pounds. Never convert.'),
    form: z.string().optional().describe("\"Dry\" if the user said dried. \"Raw\" if the user said fresh, raw or unprocessed. Wet, moist, frozen or powdered plants are different products, not \"Raw\": for any such word send its English translation and the tool will check it. Omit if the user did not say a form."),
    origin: z.string().optional().describe("Country of origin in English, e.g. \"France\". Omit for any origin."),
    stepGrams: z.number().int().positive().optional()
      .describe(`Purchase step in grams. Omit for ${DEFAULT_PURCHASE_STEP_GRAMS} g.`),
  }),
  async execute({ plant, amount, unit, form, origin, stepGrams }) {
    const quantity = toGrams(amount, unit);
    if (!quantity.ok || !quantity.grams) return { found: false, reason: quantity.reason, options: quantity.options };
    const requestedGrams = quantity.grams;

    let plants: CatalogPlant[];
    try {
      plants = await searchPlants(plant);
    } catch (error) {
      if (error instanceof CatalogReadError) return { found: false, reason: error.message };
      throw error;
    }
    if (plants.length === 0) {
      return { found: false, reason: `No plant matches "${plant}".`, options: await listPlantNames() };
    }
    if (plants.length > 1) {
      return { found: false, reason: "Several plants match. Ask the user which one.", plants };
    }

    let catalogOffers: CatalogOffer[];
    try {
      const names = await checkAgainstSite(plants[0].id, form, origin);
      if (!names.ok) return { found: false, reason: names.reason, options: names.options, plant: plants[0] };
      catalogOffers = await fetchPlantOffers(plants[0].id, { form: names.form, origin: names.origin });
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
