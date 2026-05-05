import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "./schema";
import path from "path";

// Both lib/db and artifacts/api-server are 2 levels deep from workspace root
// so ../../ always points to workspace root regardless of cwd
const dbPath = process.env.DATABASE_PATH ?? path.resolve(process.cwd(), "../../data/db.sqlite");

const sqlite = new DatabaseSync(dbPath);

sqlite.exec("PRAGMA journal_mode = WAL;");
sqlite.exec("PRAGMA foreign_keys = ON;");

export const db = drizzle(
  async (sql, params, method) => {
    const stmt = sqlite.prepare(sql);
    try {
      if (method === "run") {
        stmt.run(...(params as unknown[]));
        return { rows: [] };
      } else if (method === "get") {
        const row = stmt.get(...(params as unknown[])) as Record<string, unknown> | undefined;
        return { rows: row ? Object.values(row) : [] };
      } else {
        const rows = stmt.all(...(params as unknown[])) as Record<string, unknown>[];
        return { rows: rows.map((r) => Object.values(r)) };
      }
    } catch (e: unknown) {
      throw e;
    }
  },
  { schema }
);

export * from "./schema";
