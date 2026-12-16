export function readOptions(html: string, name: string): string[] {
  const box = html.split(`<select name="${name}">`)[1].split("</select>")[0];
  return [...box.matchAll(/<option>([^<]+)<\/option>/g)].map((found) => found[1]);
}
