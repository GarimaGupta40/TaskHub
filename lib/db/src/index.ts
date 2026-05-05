import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";
import path from "path";

const dbPath = process.env.DATABASE_PATH ?? path.resolve(process.cwd(), "../../data/db.sqlite");
const sqlite = createClient({ url: `file:${dbPath}` });

export const db = drizzle(sqlite, { schema });

export * from "./schema";
