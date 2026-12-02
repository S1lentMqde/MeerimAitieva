import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";

const here = import.meta.dirname;
const root = path.resolve(here, "..", "..");
const migrationsDir = path.join(root, "supabase", "migrations");

export type TestDb = PGlite;

/** Создаёт чистую базу PostgreSQL (WASM) и применяет все миграции по порядку. */
export async function createTestDb(): Promise<TestDb> {
  const db = await PGlite.create({ extensions: { btree_gist } });
  await db.exec(readFileSync(path.join(here, "supabase-stub.sql"), "utf8"));

  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    const sql = readFileSync(path.join(migrationsDir, file), "utf8");
    try {
      await db.exec(sql);
    } catch (error) {
      throw new Error(`Migration ${file} failed: ${(error as Error).message}`);
    }
  }
  return db;
}

/** Выполняет блок от имени роли API (anon / authenticated) с заданным пользователем. */
export async function asRole<T>(
  db: TestDb,
  role: "anon" | "authenticated" | "service_role",
  userId: string | null,
  fn: () => Promise<T>,
): Promise<T> {
  const claims = JSON.stringify(userId ? { sub: userId, role } : { role });
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [claims]);
  await db.exec(`set role ${role}`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role`);
    await db.query(`select set_config('request.jwt.claims', '', false)`);
  }
}

export async function createUser(db: TestDb, email: string, admin: boolean): Promise<string> {
  const res = await db.query<{ id: string }>(
    `insert into auth.users (email) values ($1) returning id`,
    [email],
  );
  const id = res.rows[0].id;
  if (admin) {
    await db.query(`update public.profiles set role = 'admin' where id = $1`, [id]);
  }
  return id;
}

/** Дата (YYYY-MM-DD) в часовом поясе Бишкека через n дней от сегодня. */
export async function bishkekDatePlus(db: TestDb, days: number): Promise<string> {
  const res = await db.query<{ d: string }>(
    `select to_char((now() at time zone 'Asia/Bishkek')::date + $1::int, 'YYYY-MM-DD') as d`,
    [days],
  );
  return res.rows[0].d;
}

/** Абсолютный момент для локального времени Бишкека. */
export async function bishkekInstant(db: TestDb, date: string, time: string): Promise<string> {
  const res = await db.query<{ t: string }>(
    `select ((($1::date + $2::time)::timestamp at time zone 'Asia/Bishkek'))::text as t`,
    [date, time],
  );
  return res.rows[0].t;
}

export async function expectDbError(promise: Promise<unknown>, message: RegExp | string) {
  try {
    await promise;
  } catch (error) {
    const text = (error as Error).message;
    const ok = typeof message === "string" ? text.includes(message) : message.test(text);
    if (!ok) throw new Error(`Expected error ${String(message)}, got: ${text}`);
    return;
  }
  throw new Error(`Expected error ${String(message)}, but the query succeeded`);
}
