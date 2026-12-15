import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseOfferFieldMap, parsePlantFieldMap, type OfferFieldMap, type PlantFieldMap } from "./page-fields.ts";

const GEMINI_MODEL = "gemini-3.5-flash-lite";
const SUBSCRIPTION_MODEL = "gpt-6-luna-fast";

export type FieldAskers = {
  gemini: (html: string, current: OfferFieldMap) => Promise<string>;
  chatgpt: (html: string, current: OfferFieldMap) => Promise<string>;
};

/**
 * Ask for new field locations. Gemini first. If that call errors, use the ChatGPT
 * subscription model. The reply is parsed as locations only.
 */
export async function locateOfferFields(
  html: string,
  current: OfferFieldMap,
  ask: FieldAskers = { gemini: askGemini, chatgpt: askChatGpt },
): Promise<OfferFieldMap> {
  const page = htmlForModel(html);
  try {
    return parseOfferFieldMap(await ask.gemini(page, current));
  } catch {
    return parseOfferFieldMap(await ask.chatgpt(page, current));
  }
}

export function locationPrompt(html: string, current: OfferFieldMap): string {
  return [
    "The saved field locations no longer appear on this page.",
    "Return one JSON object and nothing else.",
    "Keys: listClass, blockTag, offerHrefMarker, supplierTag, metaClass, quoteClass, stockAttr, priceAttr, unitAttr.",
    "Each value must be a tag, class, attribute, or href marker that appears in the HTML below.",
    "Do not repeat a saved location that is absent from the HTML.",
    "Do not include prices, stock amounts, supplier names, or any numbers.",
    `Saved locations that failed: ${JSON.stringify(current)}`,
    "HTML:",
    html,
  ].join("\n");
}

/** Ask for plant-card locations. The reply is saved only after it reads a plant list. */
export async function locatePlantFields(html: string, current: PlantFieldMap): Promise<PlantFieldMap> {
  const prompt = plantLocationPrompt(htmlForModel(html), current);
  try {
    return parsePlantFieldMap(await askGeminiPrompt(prompt));
  } catch {
    return parsePlantFieldMap(await askChatGptPrompt(prompt));
  }
}

function plantLocationPrompt(html: string, current: PlantFieldMap): string {
  return [
    "The saved plant-card locations no longer appear on this page.",
    "Return one JSON object and nothing else.",
    "Keys: cardClass, nameTag, botanicalTag.",
    "Each value must be a tag or class that appears in the HTML below.",
    "Do not repeat a saved location that is absent from the HTML.",
    "Do not include plant names or any numbers.",
    `Saved locations that failed: ${JSON.stringify(current)}`,
    "HTML:",
    html,
  ].join("\n");
}

async function askGemini(html: string, current: OfferFieldMap): Promise<string> {
  return askGeminiPrompt(locationPrompt(html, current));
}

async function askGeminiPrompt(prompt: string): Promise<string> {
  const key = readGeminiKey();
  if (!key) throw new Error("GEMINI_API_KEY is not set.");
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: "Return JSON only. Locations, never prices or stock." }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      }),
      signal: AbortSignal.timeout(20_000),
    },
  );
  if (!response.ok) throw new Error(`Gemini request failed (${response.status}).`);
  const body = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = body.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim();
  if (!text) throw new Error("Gemini returned no text.");
  return text;
}

async function askChatGpt(html: string, current: OfferFieldMap): Promise<string> {
  return askChatGptPrompt(locationPrompt(html, current));
}

async function askChatGptPrompt(prompt: string): Promise<string> {
  const { generateText } = await import("ai");
  const { chatgpt } = await import("eve/models/openai");
  const result = await generateText({
    model: chatgpt(SUBSCRIPTION_MODEL),
    system: "Return JSON only. Locations, never prices or stock.",
    prompt,
  });
  if (!result.text?.trim()) throw new Error("ChatGPT subscription returned no text.");
  return result.text;
}

function htmlForModel(html: string): string {
  const withoutCode = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "");
  const listings = withoutCode.indexOf('class="listings"');
  const slice = listings >= 0 ? withoutCode.slice(listings) : withoutCode;
  return slice.slice(0, 20_000);
}

function readGeminiKey(): string | undefined {
  const fromEnv = process.env.GEMINI_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i += 1) {
    try {
      const match = readFileSync(join(dir, ".env"), "utf8").match(/^GEMINI_API_KEY=(.*)$/m);
      const value = match?.[1]?.trim().replace(/^["']|["']$/g, "");
      if (value) return value;
    } catch {
      // This directory has no .env. Keep walking toward the course root.
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return undefined;
}
