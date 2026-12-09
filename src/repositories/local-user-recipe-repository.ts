import { z } from "zod";
import { recipeSchema, type Recipe } from "@/domain";
import { userRecipeStamp, type UserRecipeSyncRecord } from "@/domain/user-recipe";

export const USER_RECIPES_KEY = "cupmaster:user-recipes";
/** deleted：刪掉的配方留一個墓碑，同步時讓其他裝置也刪掉（舊資料沒有這欄）。 */
const envelope = z.object({ version: z.literal(1), recipes: z.array(recipeSchema), deleted: z.array(z.object({ id: z.string(), deletedAt: z.string() })).default([]) });
type Envelope = z.infer<typeof envelope>;
type Port = Pick<Storage, "getItem" | "setItem">;
export type UserRecipeRepoResult<T> = { ok: true; value: T } | { ok: false; message: string };

/** 我的配方：存在這支手機上；登入後在背景跟帳號同步。配方不綁豆子，沖的時候再選。 */
export class LocalUserRecipeRepository {
  constructor(private readonly storage?: Port, private readonly now = () => new Date().toISOString()) {}
  private port() { const value = this.storage ?? (typeof window !== "undefined" ? window.localStorage : null); if (!value) throw Error("storage"); return value; }
  private read(): UserRecipeRepoResult<Envelope> {
    try { const raw = this.port().getItem(USER_RECIPES_KEY); return { ok: true, value: raw ? envelope.parse(JSON.parse(raw)) : { version: 1, recipes: [], deleted: [] } }; }
    catch { return { ok: false, message: "讀不到我的配方。" }; }
  }
  private write(next: Envelope): UserRecipeRepoResult<Recipe[]> {
    try { this.port().setItem(USER_RECIPES_KEY, JSON.stringify(envelope.parse(next))); return { ok: true, value: next.recipes }; }
    catch { return { ok: false, message: "沒有存成功，請再試一次。" }; }
  }
  list(): UserRecipeRepoResult<Recipe[]> { const read = this.read(); return read.ok ? { ok: true, value: read.value.recipes } : read; }
  get(id: string): Recipe | null { const read = this.list(); return read.ok ? read.value.find(recipe => recipe.id === id) ?? null : null; }
  /** 新的放最前面；改過的也移到最前面。 */
  save(recipe: Recipe): UserRecipeRepoResult<Recipe[]> {
    const read = this.read(); if (!read.ok) return read;
    return this.write({ version: 1, recipes: [recipe, ...read.value.recipes.filter(item => item.id !== recipe.id)], deleted: read.value.deleted.filter(item => item.id !== recipe.id) });
  }
  remove(id: string): UserRecipeRepoResult<Recipe[]> {
    const read = this.read(); if (!read.ok) return read;
    return this.write({ version: 1, recipes: read.value.recipes.filter(item => item.id !== id), deleted: [...read.value.deleted.filter(item => item.id !== id), { id, deletedAt: this.now() }] });
  }
  /** 同步用：每個配方，加上刪掉的墓碑。讀不到就回 null，這次不同步。 */
  syncRecords(): UserRecipeSyncRecord[] | null {
    const read = this.read(); if (!read.ok) return null;
    return [...read.value.recipes.map(recipe => ({ id: recipe.id, recipe, deletedAt: null })), ...read.value.deleted.map(item => ({ id: item.id, recipe: null, deletedAt: item.deletedAt }))];
  }
  /** 從帳號拉下來的較新版本：有配方就放進來，墓碑就刪掉。列表照最後修改排。 */
  putSynced(record: UserRecipeSyncRecord): { ok: true } | { ok: false; message: string } {
    const read = this.read(); if (!read.ok) return read;
    const recipes = read.value.recipes.filter(item => item.id !== record.id), deleted = read.value.deleted.filter(item => item.id !== record.id);
    const next = record.recipe
      ? { version: 1 as const, recipes: [...recipes, record.recipe].sort((a, b) => userRecipeStamp({ id: b.id, recipe: b, deletedAt: null }).localeCompare(userRecipeStamp({ id: a.id, recipe: a, deletedAt: null }))), deleted }
      : { version: 1 as const, recipes, deleted: [...deleted, { id: record.id, deletedAt: record.deletedAt ?? this.now() }] };
    const written = this.write(next);
    return written.ok ? { ok: true } : written;
  }
}
