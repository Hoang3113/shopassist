import { z } from "zod";

export const createFaqSchema = z.object({
  question: z
    .string({ error: "question phải là chuỗi và không được để trống" })
    .trim()
    .min(1, "question không được để trống")
    .max(500, "question tối đa 500 ký tự"),
  answer: z
    .string({ error: "answer phải là chuỗi và không được để trống" })
    .trim()
    .min(1, "answer không được để trống")
    .max(5000, "answer tối đa 5000 ký tự"),
  category: z
    .string({ error: "category phải là chuỗi" })
    .trim()
    .min(1, "category không được để trống nếu có truyền")
    .max(100, "category tối đa 100 ký tự")
    .nullable()
    .optional(),
});

export type CreateFaqInput = z.infer<typeof createFaqSchema>;
