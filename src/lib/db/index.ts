import "server-only";
import { sslConfig } from "./ssl";
import { SCHEMA_SQL } from "./schema";

/**
 * 최소한의 DB 추상화.
 * - DATABASE_URL 이 있으면 PostgreSQL(pg Pool) — 운영(Supabase/Neon 등)
 * - 없으면 PGlite(WASM Postgres) — 로컬 개발·자동화 테스트. 외부 서비스 없이 동일한 SQL로 동작.
 *   PGLITE_DIR 이 있으면 해당 폴더에 영속 저장, 없으면 메모리.
 */
export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  tx<T>(fn: (q: Db["query"]) => Promise<T>): Promise<T>;
  /** 여러 SQL 문을 한 번에 실행 (파라미터 없음) */
  exec(sql: string): Promise<void>;
  kind: "postgres" | "pglite";
}

declare global {
  // eslint-disable-next-line no-var
  var __classlensDb: Promise<Db> | undefined;
}

async function createPostgres(url: string): Promise<Db> {
  const { Pool } = await import("pg");
  const pool = new Pool({
    connectionString: url,
    max: Number(process.env.DB_POOL_MAX ?? 5),
    idleTimeoutMillis: 10_000,
    ssl: sslConfig(url),
  });
  const query: Db["query"] = async (sql, params = []) => {
    const res = await pool.query(sql, params as unknown[]);
    return res.rows as never;
  };
  return {
    kind: "postgres",
    query,
    async exec(sql) {
      await pool.query(sql);
    },
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn(async (sql, params = []) => (await client.query(sql, params as unknown[])).rows as never);
        await client.query("COMMIT");
        return result;
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      } finally {
        client.release();
      }
    },
  };
}

async function createPglite(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = process.env.PGLITE_DIR;
  const pg = dir ? new PGlite(dir) : new PGlite();
  await pg.waitReady;
  // PGlite는 단일 연결이므로 트랜잭션을 직렬화한다.
  let chain: Promise<unknown> = Promise.resolve();
  const serialize = <T,>(fn: () => Promise<T>): Promise<T> => {
    const next = chain.then(fn, fn);
    chain = next.catch(() => undefined);
    return next;
  };
  const rawQuery = async (sql: string, params: unknown[] = []) => (await pg.query(sql, params as never[])).rows as never;
  return {
    kind: "pglite",
    query: (sql, params) => serialize(() => rawQuery(sql, params)),
    exec: (sql) => serialize(async () => void (await pg.exec(sql))),
    tx(fn) {
      return serialize(async () => {
        await pg.query("BEGIN");
        try {
          const r = await fn(rawQuery);
          await pg.query("COMMIT");
          return r;
        } catch (e) {
          await pg.query("ROLLBACK");
          throw e;
        }
      });
    },
  };
}

async function init(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  const db = url ? await createPostgres(url) : await createPglite();
  // 스키마는 idempotent 하므로 콜드 스타트 시 1회 적용한다. (운영에서 끄려면 DB_AUTO_MIGRATE=false)
  if (db.kind === "pglite" || process.env.DB_AUTO_MIGRATE !== "false") {
    await db.exec(SCHEMA_SQL);
  }
  return db;
}

export function getDb(): Promise<Db> {
  if (!globalThis.__classlensDb) {
    globalThis.__classlensDb = init().catch((e) => {
      globalThis.__classlensDb = undefined;
      throw e;
    });
  }
  return globalThis.__classlensDb;
}
