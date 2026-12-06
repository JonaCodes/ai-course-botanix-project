import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const plantsFile = new URL("../data/plants.csv", import.meta.url);
const ratesPerKg = [10, 20, 30, 40, 50];
const stockLevelsGrams = [1500, 500, 1000, 2000, 2500];
const originsByPlant = {
  centella: ["France", "India", "France", "France", "Sri Lanka"],
  chamomile: ["Egypt", "Croatia", "France"],
  "holy-basil": ["India", "Nepal"],
  "lemon-balm": ["France", "Poland", "United States"],
  peppermint: ["United States", "Germany"],
  calendula: ["Egypt", "France"],
  sage: ["Türkiye", "Greece", "France"],
};

export const suppliers = [
  { id: "alder-creek", name: "Alder Creek Botanicals", quoteGrams: 100 },
  { id: "merewood", name: "Merewood Herb Supply", quoteGrams: 500 },
  { id: "juniper-row", name: "Juniper & Row", quoteGrams: 1000 },
  { id: "stone-mill", name: "Stone Mill Botanicals", quoteGrams: 500 },
  {
    id: "kaveri",
    name: "Kaveri Herb Co.",
    quoteGrams: 1000,
    plants: ["centella", "holy-basil"],
  },
  {
    id: "vale",
    name: "Vale Herb Growers",
    quoteGrams: 100,
    plants: ["peppermint", "lemon-balm", "sage", "calendula", "chamomile"],
  },
];

export async function loadCatalog() {
  const [header, ...rows] = (await readFile(plantsFile, "utf8"))
    .trim()
    .split(/\r?\n/);
  if (header !== "plant_id,common_name,botanical_name,days_to_harvest") {
    throw new Error("Unexpected header in data/plants.csv");
  }
  const plants = rows.map((row) => {
    const [id, name, botanical] = row.split(",");
    const origins = originsByPlant[id];
    if (!origins || !name || !botanical)
      throw new Error(`Unknown plant row: ${row}`);
    return { id, name, botanical, origins };
  });
  const offers = plants.flatMap((plant) => {
    const vendors = suppliers.filter(
      (supplier) => !supplier.plants || supplier.plants.includes(plant.id),
    );
    const firstRate = stableNumber(`pricing:${plant.id}`) % ratesPerKg.length;
    return vendors.map((supplier, index) => {
      const id = `${plant.id}--${supplier.id}`;
      const dollarsPerKg = ratesPerKg[(firstRate + index) % ratesPerKg.length];
      return {
        id,
        plant,
        supplier,
        cents: (dollarsPerKg * 100 * supplier.quoteGrams) / 1000,
        stockGrams:
          stockLevelsGrams[
            stableNumber(`stock:${id}`) % stockLevelsGrams.length
          ],
        form: stableNumber(`form:${id}`) % 3 === 0 ? "Raw" : "Dry",
        origin: plant.origins[index % plant.origins.length],
      };
    });
  });
  return { plants, offers };
}

function stableNumber(value) {
  return createHash("sha256").update(value).digest().readUInt32BE(0);
}
