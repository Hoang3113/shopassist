import { query } from "../db.ts";

export interface SearchFaq {
  id: number;
  question: string;
  answer: string;
}

export async function loadAllFaqs(): Promise<SearchFaq[]> {
  const result = await query<SearchFaq>(
    "SELECT id, question, answer FROM faqs ORDER BY id ASC",
  );
  return result.rows;
}
