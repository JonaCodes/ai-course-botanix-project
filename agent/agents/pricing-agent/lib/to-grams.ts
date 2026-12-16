import { DEFAULT_PURCHASE_STEP_GRAMS as STEP } from "../consts.ts";

export function toGrams(amount: number, unit: string) {
  const gramsPerUnit: Record<string, number> = { g: 1, kg: 1000 };
  const perUnit = gramsPerUnit[unit.toLowerCase()];
  if (!perUnit) return { ok: false, reason: `Unknown unit "${unit}". Ask for grams or kg.` };
  // Removes decimal noise (16.1 * 1000 = 16100.000000000002) without rounding what the user asked for.
  const grams = Number((amount * perUnit).toFixed(6));
  if (grams <= 0) return { ok: false, reason: "The amount must be more than 0." };
  if (grams % STEP !== 0) {
    const below = Math.floor(grams / STEP) * STEP;
    const options = [below, below + STEP].filter((option) => option > 0);
    return { ok: false, reason: `Orders go in ${STEP} g steps. Ask the user which amount.`, options };
  }
  return { ok: true, grams };
}
