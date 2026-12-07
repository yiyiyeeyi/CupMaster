import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(resolve(process.cwd(), "db/migrations/0001_init.sql"), "utf8");
const timingSql = sql.split("alter column accumulated_pause_seconds")[1];

describe("REQ-4 timing migration", () => {
  it("keeps completed total seconds integer and upgrades pause precision without rewriting records", () => {
    expect(sql).toContain("actual_total_time_seconds integer null");
    expect(timingSql).toContain(" type numeric using accumulated_pause_seconds::numeric");
    expect(timingSql).toContain("execution_run integer null check (execution_run is null or execution_run > 0)");
    expect(timingSql).toContain("current_stage_paused_seconds numeric null");
  });
});

describe("Cloud 1 migration contract", () => {
  it("is non-empty", () => expect(sql.length).toBeGreaterThan(1000));
  it("creates all three core tables", () => ["profiles", "brews", "suggested_plans"].forEach((table) => expect(sql).toContain(`create table public.${table}`)));
  it("does not create permissive anon policy", () => { expect(sql).not.toMatch(/to anon/i); expect(sql).not.toMatch(/using\s*\(\s*true\s*\)/i); });
  it("contains exact status constraints", () => { expect(sql).toContain("'not_started', 'in_progress', 'paused', 'completed', 'abandoned'"); expect(sql).toContain("'not_requested', 'pending', 'completed', 'failed'"); });
  it("contains the Suggested Plan v2 invariant", () => expect(sql).toContain("suggested_plans_v2_lifecycle_check"));
  it("contains required indexes", () => ["brews_user_updated_idx", "brews_user_execution_idx", "suggested_plans_source_brew_idx", "suggested_plans_one_plan_per_result_idx"].forEach((index) => expect(sql).toContain(index)));
  it("creates cyclic references only after both tables", () => expect(sql.indexOf("alter table public.brews add constraint brews_source_suggested_plan_fk")).toBeGreaterThan(sql.indexOf("create table public.suggested_plans")));
  it("uses deferred graph foreign keys", () => expect(sql.match(/deferrable initially deferred/g)?.length).toBeGreaterThanOrEqual(3));
  it("contains no hard-coded user UUID", () => expect(sql).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i));
  it("contains no service-role secret", () => expect(sql).not.toMatch(/service.?role|sb_secret_/i));
  it("contains no Demo fixture data", () => expect(sql).not.toMatch(/demo-brew|demo-plan|Demo Brewer/));
});

const read = (name: string) => readFileSync(resolve(process.cwd(), "db/migrations", name), "utf8").replaceAll("\r\n", "\n");
const ownerKeys = read("0002_owner_composite_primary_keys.sql");
const habits = read("0003_brewing_habits.sql");
const initSql = read("0001_init.sql");
const allMigrations = [initSql, ownerKeys, habits];

describe("Owner-scoped primary keys migration", () => {
  it("re-keys brews and suggested_plans on (user_id, id)", () => {
    for (const table of ["brews", "suggested_plans"]) {
      expect(ownerKeys).toContain(`alter table public.${table} drop constraint ${table}_pkey;`);
      expect(ownerKeys).toContain(`alter table public.${table} add constraint ${table}_pkey primary key (user_id, id);`);
    }
  });
  it("keeps the (id, user_id) unique constraints the deferred graph foreign keys reference", () => {
    expect(ownerKeys).not.toMatch(/drop constraint (brews|suggested_plans)_id_user_unique/);
    expect(sql).toContain("references public.brews(id, user_id)");
    expect(sql).toContain("references public.suggested_plans(id, user_id)");
  });
  it("leaves the already-applied init migration untouched", () => {
    expect(initSql).toContain("create table public.brews (\n  id text primary key,");
    expect(initSql).toContain("create table public.suggested_plans (\n  id text primary key,");
  });
});

describe("Brewing habits migration", () => {
  it("creates one owner-keyed row per user with a JSON object payload", () => {
    expect(habits).toContain("create table if not exists public.brewing_habits");
    expect(habits).toContain('user_id uuid primary key references public."user"(id) on delete cascade');
    expect(habits).toContain("brewing_habits_payload_shape_check check (jsonb_typeof(payload) = 'object')");
    expect(habits).toContain("revision bigint not null default 1 check (revision >= 1)");
    expect(habits).toContain("deleted_at timestamptz null");
  });
  it("maintains updated_at with the shared trigger", () => expect(habits).toContain("create trigger brewing_habits_set_updated_at before update on public.brewing_habits"));
});

describe("All migrations", () => {
  it("use the runner's numbered file names", () => expect(["0001_init.sql", "0002_owner_composite_primary_keys.sql", "0003_brewing_habits.sql"].every(name => /^\d{4}_\w+\.sql$/.test(name))).toBe(true));
  it("contain no hard-coded user UUID, secret, permissive policy or fixture data", () => {
    for (const text of allMigrations) {
      expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i);
      expect(text).not.toMatch(/service.?role|sb_secret_/i);
      expect(text).not.toMatch(/to anon/i);
      expect(text).not.toMatch(/demo-brew|demo-plan|Demo Brewer/);
    }
  });
});
