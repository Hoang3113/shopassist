import { z } from "zod";

export const SEARCH_QUERY_MAX_CODE_POINTS = 500;

export const searchSchema = z.object(
  {
    query: z
      .string({ error: "query phải là chuỗi và không được để trống" })
      .trim()
      .min(1, "query không được để trống")
      .refine((s) => [...s].length <= SEARCH_QUERY_MAX_CODE_POINTS, "query tối đa 500 ký tự"),
  },
  { error: "Body phải là object JSON có trường query" },
);

export type SearchInput = z.infer<typeof searchSchema>;
