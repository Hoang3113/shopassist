import { Pool } from "pg";
import type { QueryResult, QueryResultRow } from "pg";
import { config } from "./config.ts";

export const pool = new Pool({
  connectionString: config.databaseUrl,
  connectionTimeoutMillis: 10000,
});

pool.on("error", (err: Error) => {
  console.error("[pg pool] Unexpected idle client error:", err.message);
});

export function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: readonly unknown[],
): Promise<QueryResult<T>> {
  return pool.query<T>(text, params ? [...params] : undefined);
}

export async function closePool(): Promise<void> {
  await pool.end();
}
