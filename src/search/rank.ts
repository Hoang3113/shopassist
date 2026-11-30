import { tokenize } from "./normalize.ts";
import { scoreTokens } from "./similarity.ts";

export interface RankableFaq {
  readonly id: number;
  readonly question: string;
}

export type RankedFaq<T extends RankableFaq> = T & {
  readonly score: number;
};

export function rankFaqs<T extends RankableFaq>(
  queryTokens: readonly string[],
  faqs: readonly T[],
  topK: number,
): RankedFaq<T>[] {
  if (topK <= 0) {
    return [];
  }
  const scored = faqs.map((faq) => ({
    ...faq,
    score: scoreTokens(queryTokens, tokenize(faq.question)),
  }));
  scored.sort((a, b) => b.score - a.score || a.id - b.id);
  return scored.slice(0, topK);
}
