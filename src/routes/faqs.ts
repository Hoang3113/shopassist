import { Router } from "express";
import type { Request, Response } from "express";
import { query } from "../db.ts";
import { createFaqSchema } from "../schemas/faq.schema.ts";

interface FaqRow {
  id: number;
  question: string;
  answer: string;
  category: string | null;
  created_at: Date;
  updated_at: Date;
}

export const faqsRouter = Router();

faqsRouter.get("/faqs", async (_req: Request, res: Response) => {
  const result = await query<FaqRow>(
    `SELECT id, question, answer, category, created_at, updated_at
     FROM faqs
     ORDER BY id ASC`,
  );
  res.status(200).json({ data: result.rows });
});

faqsRouter.post("/faqs", async (req: Request, res: Response) => {
  const input = createFaqSchema.parse(req.body);
  const result = await query<FaqRow>(
    `INSERT INTO faqs (question, answer, category)
     VALUES ($1, $2, $3)
     RETURNING id, question, answer, category, created_at, updated_at`,
    [input.question, input.answer, input.category ?? null],
  );
  res.status(201).json({ data: result.rows[0] });
});
