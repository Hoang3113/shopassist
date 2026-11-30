import { Router } from "express";
import type { Request, Response } from "express";
import { searchSchema } from "../schemas/search.schema.ts";
import { tokenize } from "../search/normalize.ts";
import { rankFaqs } from "../search/rank.ts";
import type { SearchFaq } from "../search/loadFaqs.ts";

export const SEARCH_TOP_K = 3;

export interface SearchRouterDeps {
  loadFaqs: () => Promise<readonly SearchFaq[]>;
  threshold: number;
}

export function createSearchRouter(deps: SearchRouterDeps): Router {
  const router = Router();

  router.post("/search", async (req: Request, res: Response) => {
    const { query } = searchSchema.parse(req.body);
    const tokens = tokenize(query);
    if (tokens.length === 0) {
      res.status(200).json({ matched: false, threshold: deps.threshold, results: [] });
      return;
    }

    const faqs = await deps.loadFaqs();
    const ranked = rankFaqs(tokens, faqs, SEARCH_TOP_K);
    const top = ranked[0];
    const matched = top !== undefined && top.score >= deps.threshold;

    res.status(200).json({
      matched,
      threshold: deps.threshold,
      results: ranked.map(({ id, question, answer, score }) => ({
        id,
        question,
        answer,
        score,
      })),
    });
  });

  return router;
}
