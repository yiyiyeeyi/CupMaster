import "server-only";
import type { Pool } from "pg";
import { z } from "zod";
import { toSharedCup, toSharedRecipe, type SharedCup, type SharedCupDetail } from "@/domain/shared-cup";
import { remoteFailure } from "./repository-errors";
import type { RemoteResult } from "./remote-repository-contracts";

const brewId = z.string().trim().min(1).max(180);
const failed = () => remoteFailure("persistence_failed", "Shared cups are temporarily unavailable.");
const iso = (value: unknown) => value instanceof Date ? value.toISOString() : typeof value === "string" ? value : null;

/** 公開／取消公開自己的一杯，或查自己哪幾杯是公開的。只碰登入者自己的資料。 */
export async function handleShare(database: Pool, owner: string, action: string, args: unknown[]): Promise<RemoteResult<unknown>> {
  try {
    if (action === "mine") {
      const rows = await database.query<{ brew_id: string }>("select brew_id from public.shared_brews where user_id = $1", [owner]);
      return { ok: true, value: rows.rows.map(row => row.brew_id) };
    }
    const id = brewId.safeParse(args[0]);
    if (!id.success) return remoteFailure("invalid_data", "Invalid cup.");
    if (action === "unpublish") {
      await database.query("delete from public.shared_brews where user_id = $1 and brew_id = $2", [owner, id.data]);
      return { ok: true, value: null };
    }
    if (action !== "publish") return remoteFailure("not_found", "Cloud operation was not found.");
    const profile = await database.query("select 1 from public.profiles where id = $1 and deleted_at is null", [owner]);
    if (!profile.rowCount) return remoteFailure("permission_denied", "Set a nickname before sharing.");
    const brew = await database.query("select 1 from public.brews where user_id = $1 and id = $2 and deleted_at is null and record_status = 'saved'", [owner, id.data]);
    if (!brew.rowCount) return remoteFailure("not_found", "This cup has not reached the cloud yet.");
    await database.query("insert into public.shared_brews (user_id, brew_id) values ($1, $2) on conflict do nothing", [owner, id.data]);
    return { ok: true, value: null };
  } catch {
    return failed();
  }
}

type Row = { public_id: string; shared_at: unknown; display_name: string; completed_at: unknown; recipe_snapshot: unknown; flavor_feedback: unknown; record_details: unknown };
const SELECT = `select s.public_id, s.shared_at, p.display_name, b.completed_at, b.recipe_snapshot, b.flavor_feedback, b.record_details
       from public.shared_brews s
       join public.brews b on b.user_id = s.user_id and b.id = s.brew_id and b.deleted_at is null and b.record_status = 'saved'
       join public.profiles p on p.id = s.user_id and p.deleted_at is null`;
const card = (row: Row) => toSharedCup({ brewId: String(row.public_id), nickname: String(row.display_name), sharedAt: iso(row.shared_at) ?? "", completedAt: iso(row.completed_at),
  recipeSnapshot: row.recipe_snapshot, flavorFeedback: row.flavor_feedback, recordDetails: row.record_details });

/** 大家在沖：最新公開的幾杯。不需要登入，不回傳任何帳號資訊，只有暱稱。 */
export async function listSharedCups(database: Pool, limit = 30): Promise<SharedCup[]> {
  const rows = await database.query<Row>(`${SELECT} order by s.shared_at desc limit $1`, [Math.min(Math.max(limit, 1), 60)]);
  return rows.rows.flatMap(row => { const value = card(row); return value ? [value] : []; });
}

/** 一杯公開的完整內容（含怎麼沖），給「用這杯沖」和收藏用。 */
export async function getSharedCup(database: Pool, publicId: string): Promise<SharedCupDetail | null> {
  if (!z.uuid().safeParse(publicId).success) return null;
  const rows = await database.query<Row>(`${SELECT} where s.public_id = $1`, [publicId]);
  const row = rows.rows[0];
  if (!row) return null;
  const cup = card(row), recipe = toSharedRecipe(row.recipe_snapshot);
  return cup && recipe ? { cup, recipe } : null;
}
