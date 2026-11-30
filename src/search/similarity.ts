/**
 * Pure string similarity helpers for search.
 * Inputs are expected to be already normalized/tokenized by the caller.
 */

export function levenshtein(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  if (a.length === 0) {
    return b.length;
  }
  if (b.length === 0) {
    return a.length;
  }

  const m = a.length;
  const n = b.length;
  // dp[i][j] = distance between first i chars of a and first j chars of b
  const dp: number[][] = [];
  for (let i = 0; i <= m; i++) {
    const row: number[] = new Array<number>(n + 1).fill(0);
    row[0] = i;
    dp.push(row);
  }
  for (let j = 0; j <= n; j++) {
    dp[0]![j] = j;
  }

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(
        dp[i - 1]![j]! + 1, // deletion
        dp[i]![j - 1]! + 1, // insertion
        dp[i - 1]![j - 1]! + cost, // substitution
      );
    }
  }
  return dp[m]![n]!;
}

export function similarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) {
    return 1;
  }
  return 1 - levenshtein(a, b) / maxLen;
}

export function scoreTokens(queryTokens: readonly string[], faqTokens: readonly string[]): number {
  if (queryTokens.length === 0 || faqTokens.length === 0) {
    return 0;
  }
  let total = 0;
  for (const queryToken of queryTokens) {
    let best = 0;
    for (const faqToken of faqTokens) {
      const s = similarity(queryToken, faqToken);
      if (s > best) {
        best = s;
      }
    }
    total += best;
  }
  return total / queryTokens.length;
}
