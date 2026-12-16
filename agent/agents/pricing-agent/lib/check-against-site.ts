import { catalogUrl, readPage } from "./catalog.ts";
import { checkNames } from "./check-names.ts";

export async function checkAgainstSite(plantId: string, form?: string, origin?: string) {
  const html = await readPage(catalogUrl(`/botanicals/${plantId}`));
  return checkNames(html, form, origin);
}
