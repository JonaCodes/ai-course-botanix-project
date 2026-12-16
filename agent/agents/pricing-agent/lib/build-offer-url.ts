import { catalogUrl, readPage } from "./catalog.ts";
import { checkNames } from "./check-names.ts";

export async function buildOfferUrl(plantId: string, form?: string, origin?: string) {
  const html = await readPage(catalogUrl(`/botanicals/${plantId}`));
  const names = checkNames(html, form, origin);
  if (!names.ok) return names;
  return { ok: true, url: catalogUrl(`/botanicals/${plantId}`, { form: names.form, origin: names.origin }) };
}
