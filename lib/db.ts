import { PGlite } from "@electric-sql/pglite";
import { Pool, Client } from "pg";
import { EventEmitter } from "node:events";
const globalSignals = globalThis as typeof globalThis & {
  mdSignals?: EventEmitter;
};
export const positions = (globalSignals.mdSignals ??=
  new EventEmitter().setMaxListeners(0));
function startListener() {
  const client = new Client({
    connectionString:
      process.env.TRACKING_DATABASE_URL || process.env.DATABASE_URL,
  });
  client.on("notification", (n) => {
    if (n.payload) positions.emit(n.payload);
  });
  client.on("error", () => {});
  client.once("end", () => setTimeout(startListener, 5000).unref());
  client
    .connect()
    .then(() => client.query("listen md_positions"))
    .catch(() => client.end().catch(() => {}));
}
import { readFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
export type Row = Record<string, any>;
type Query = (sql: string, params?: unknown[]) => Promise<{ rows: Row[] }>;
export type Tx = { query: Query };
async function open() {
  const sql = await readFile(
    join(process.cwd(), "supabase/migrations/001_desk.sql"),
    "utf8",
  );
  if (process.env.DATABASE_URL) {
    startListener();
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 8,
    });
    return {
      transaction: async <T>(fn: (q: Tx) => Promise<T>) => {
        const c = await pool.connect();
        try {
          await c.query("begin");
          const r = await fn(c);
          await c.query("commit");
          return r;
        } catch (e) {
          await c.query("rollback");
          throw e;
        } finally {
          c.release();
        }
      },
    };
  }
  if (
    process.env.NODE_ENV === "production" &&
    process.env.MEDIDASH_LOCAL_DEMO !== "1"
  )
    throw Error("Database configuration required");
  await mkdir(".medidash", { recursive: true, mode: 0o700 });
  const db = new PGlite(".medidash/data");
  await db.listen("md_positions", (id) => positions.emit(id));
  await db.exec(sql);
  await db.exec(
    await readFile(
      join(process.cwd(), "supabase/migrations/003_operations.sql"),
      "utf8",
    ),
  );
  await db.exec(
    await readFile(
      join(process.cwd(), "supabase/migrations/004_patient_phone.sql"),
      "utf8",
    ),
  );
  return {
    transaction: async <T>(fn: (q: Tx) => Promise<T>) =>
      db.transaction((t) => fn(t as Tx)),
  };
}
const g = globalThis as typeof globalThis & { desk?: ReturnType<typeof open> };
export async function transaction<T>(fn: (q: Tx) => Promise<T>) {
  return (await (g.desk ??= open())).transaction(fn);
}
