import { writeFileSync } from "node:fs";

const snapshot = Date.parse("2026-12-06");
const millisecondsPerDay = 86_400_000;
let seed = 20261206;

const plants = [
  ["chamomile", "German chamomile", "Matricaria recutita", 60],
  ["holy-basil", "Holy basil", "Ocimum tenuiflorum", 50],
  ["lemon-balm", "Lemon balm", "Melissa officinalis", 65],
  ["peppermint", "Peppermint", "Mentha × piperita", 70],
  ["calendula", "Calendula", "Calendula officinalis", 55],
  ["centella", "Gotu kola", "Centella asiatica", 85],
  ["sage", "Common sage", "Salvia officinalis", 75],
];

function sampleInteger([min, max]) {
  seed = (seed * 48_271) % 2_147_483_647;
  return min + (seed % (max - min + 1));
}

function isoDate(offset) {
  return new Date(snapshot + offset * millisecondsPerDay)
    .toISOString()
    .slice(0, 10);
}

function recordId(prefix, index) {
  return `${prefix}-${String(index + 1).padStart(3, "0")}`;
}

// Each bed grows one lot at a time. Allow a few days between harvest and replanting.
const lots = [];
for (const aisle of "ABCDEFGH") {
  for (let station = 1; station <= 8; station++) {
    const bed = `${aisle}${station}`;
    let plantedDay = -540 + sampleInteger([0, 45]);
    while (plantedDay <= 0) {
      const [plantId, , , daysToHarvest] = plants[sampleInteger([0, plants.length - 1])];
      const harvestDay = plantedDay + daysToHarvest + sampleInteger([-4, 12]);
      lots.push({
        bed,
        plantId,
        plantedDate: isoDate(plantedDay),
        harvestedDate: harvestDay <= 0 ? isoDate(harvestDay) : null,
      });
      plantedDay = harvestDay + sampleInteger([2, 9]);
    }
  }
}

lots.sort((left, right) => left.plantedDate.localeCompare(right.plantedDate));
const plantings = lots.map(({ plantId, plantedDate, bed }, index) => [
  recordId("PL", index), plantId, plantedDate, bed,
]);

const harvests = lots
  .map(({ harvestedDate }, index) => [recordId("PL", index), harvestedDate])
  .filter(([, harvestedDate]) => harvestedDate)
  .sort((left, right) => left[1].localeCompare(right[1]))
  .map(([plantingId, harvestedDate], index) => [
    recordId("HV", index),
    plantingId,
    harvestedDate,
  ]);

function writeCsv(filename, header, rows) {
  const csv = [header, ...rows].map((row) => row.join(",")).join("\n");
  writeFileSync(new URL(filename, import.meta.url), `${csv}\n`, "utf8");
}

writeCsv(
  "plants.csv",
  ["plant_id", "common_name", "botanical_name", "days_to_harvest"],
  plants,
);
writeCsv(
  "plantings.csv",
  ["planting_id", "plant_id", "planted_date", "bed"],
  plantings,
);
writeCsv(
  "harvests.csv",
  ["harvest_id", "planting_id", "harvested_date"],
  harvests,
);
