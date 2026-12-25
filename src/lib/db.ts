import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { postgresConfig } from "./pg-config";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const cache = globalThis as unknown as {
  dbPool?: pg.Pool;
  dbLocal?: Promise<PGlite>;
  dbReady?: Promise<void>;
};

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  await ready();
  if (databaseUrl !== "") {
    return (await pool().query(text, params)).rows as T[];
  }
  cache.dbLocal ??= startLocal().catch((error: unknown) => {
    cache.dbLocal = undefined;
    throw error;
  });
  return (await (await cache.dbLocal).query<T>(text, params)).rows;
}

export async function sqlOne<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await sql<T>(text, params);
  return rows[0] ?? null;
}

export async function pingDatabase(): Promise<boolean> {
  try {
    await sql("select 1 as ok");
    return true;
  } catch {
    return false;
  }
}

function pool(): pg.Pool {
  if (!cache.dbPool) {
    cache.dbPool = new pg.Pool({ ...postgresConfig(databaseUrl), max: 5 });
    cache.dbPool.on("error", (error) => {
      console.error("[clientchase:db] idle postgres client error", error.message);
    });
  }
  return cache.dbPool;
}

async function ready(): Promise<void> {
  cache.dbReady ??= ensureReady().catch((error: unknown) => {
    cache.dbReady = undefined;
    throw error;
  });
  await cache.dbReady;
}

async function ensureReady(): Promise<void> {
  const building =
    process.env.npm_lifecycle_event === "build" || process.env.NEXT_PHASE === "phase-production-build";
  if (databaseUrl !== "") {
    if (!building) await migratePostgres();
    return;
  }
  const allowPglite = (process.env.CLIENTCHASE_ALLOW_PGLITE?.trim() ?? "") !== "";
  const production = process.env.NODE_ENV === "production";
  const hosted = (process.env.RENDER?.trim() ?? "") !== "" || (process.env.REQUIRE_DATABASE_URL?.trim() ?? "") !== "";
  if ((hosted || production) && !allowPglite && !building) {
    throw new Error("DATABASE_URL is required in production.");
  }
  cache.dbLocal ??= startLocal().catch((error: unknown) => {
    cache.dbLocal = undefined;
    throw error;
  });
  await cache.dbLocal;
}

async function migratePostgres(): Promise<void> {
  const client = new pg.Client(postgresConfig(process.env.DATABASE_URL_UNPOOLED?.trim() || databaseUrl));
  await client.connect();
  try {
    await client.query("select pg_advisory_lock(872314)");
    await client.query(
      "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
    );
    const done = new Set((await client.query<{ name: string }>("select name from schema_migrations")).rows.map((row) => row.name));
    const files = (await readdir("migrations").catch(() => [])).filter((file) => file.endsWith(".sql")).sort();
    for (const file of files.filter((name) => !done.has(name))) {
      await client.query("begin");
      try {
        await client.query(await readFile(`migrations/${file}`, "utf8"));
        await client.query("insert into schema_migrations (name) values ($1) on conflict (name) do nothing", [file]);
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
    }
  } finally {
    await client.query("select pg_advisory_unlock(872314)").catch(() => undefined);
    await client.end();
  }
}

async function startLocal(): Promise<PGlite> {
  const db = new PGlite(process.env.NODE_ENV === "production" ? undefined : ".pglite");
  try {
    await db.exec("create table if not exists schema_migrations (name text primary key)");
    const done = new Set(
      (await db.query<{ name: string }>("select name from schema_migrations")).rows.map((r) => r.name),
    );
    const files = (await readdir("migrations").catch(() => [])).filter((f) => f.endsWith(".sql")).sort();
    for (const file of files.filter((f) => !done.has(f))) {
      const migration = await readFile(`migrations/${file}`, "utf8");
      await db.transaction(async (tx) => {
        await tx.exec(migration);
        await tx.query("insert into schema_migrations (name) values ($1)", [file]);
      });
    }
    return db;
  } catch (error) {
    await db.close().catch(() => undefined);
    throw error;
  }
}
