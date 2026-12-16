/**
 * Trims the address and lowercases only the domain. The local part is kept as
 * supplied, because its case can be meaningful.
 */
export function normalizeAddress(raw: string): string {
  const trimmed = raw.trim();
  const at = trimmed.lastIndexOf('@');
  if (at <= 0 || at === trimmed.length - 1) {
    throw new Error(`invalid address: ${JSON.stringify(raw)}`);
  }
  return `${trimmed.slice(0, at)}@${trimmed.slice(at + 1).toLowerCase()}`;
}
