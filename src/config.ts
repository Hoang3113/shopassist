import "dotenv/config";
import { z } from "zod";

// TẠM, chọn lại từ golden dataset
const DEFAULT_SEARCH_THRESHOLD = 0.6;

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().trim().min(1, "DATABASE_URL is required"),
  SEARCH_THRESHOLD: z
    .string()
    .trim()
    .regex(/^\d+(\.\d+)?$/, "SEARCH_THRESHOLD phải là số thập phân dạng 0.6")
    .transform(Number)
    .pipe(z.number().min(0, "SEARCH_THRESHOLD phải >= 0").max(1, "SEARCH_THRESHOLD phải <= 1"))
    .optional(),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const details = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
  console.error("Invalid environment variables:", details.join("; "));
  process.exit(1);
}

export const config = {
  port: parsed.data.PORT,
  databaseUrl: parsed.data.DATABASE_URL,
  searchThreshold: parsed.data.SEARCH_THRESHOLD ?? DEFAULT_SEARCH_THRESHOLD,
} as const;
