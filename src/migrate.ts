import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { closePool, pool } from "./db.ts";

const currentDir = dirname(fileURLToPath(import.meta.url));
const migrationPath = resolve(currentDir, "../sql/001_init.sql");

try {
  const sql = await readFile(migrationPath, "utf8");
  await pool.query(sql);
  console.log("Migration completed: sql/001_init.sql");
} catch (err) {
  console.error("Migration failed:", err);
  process.exitCode = 1;
} finally {
  await closePool();
}
