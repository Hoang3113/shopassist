/**
 * Pure text normalization and tokenization helpers for search.
 * Note: tokenize() calls normalize() internally before splitting and filtering tokens.
 */

export function normalize(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9%]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(input: string): string[] {
  const normalized = normalize(input);
  if (normalized === "") {
    return [];
  }
  return normalized.split(" ").filter((token) => /[a-z0-9]/.test(token));
}
