import { z } from "zod";
import { recipeSchema, type Recipe } from "@/domain";

export const USER_RECIPES_KEY = "cupmaster:user-recipes";
const envelope = z.object({ version: z.literal(1), recipes: z.array(recipeSchema) });
type Port = Pick<Storage, "getItem" | "setItem">;
export type UserRecipeRepoResult<T> = { ok: true; value: T } | { ok: false; message: string };

/** 我的配方：存在這支手機上。配方不綁豆子，沖的時候再選。 */
export class LocalUserRecipeRepository {
  constructor(private readonly storage?: Port) {}
  private port() { const value = this.storage ?? (typeof window !== "undefined" ? window.localStorage : null); if (!value) throw Error("storage"); return value; }
  list(): UserRecipeRepoResult<Recipe[]> {
    try { const raw = this.port().getItem(USER_RECIPES_KEY); return { ok: true, value: raw ? envelope.parse(JSON.parse(raw)).recipes : [] }; }
    catch { return { ok: false, message: "讀不到我的配方。" }; }
  }
  get(id: string): Recipe | null { const read = this.list(); return read.ok ? read.value.find(recipe => recipe.id === id) ?? null : null; }
  private write(recipes: Recipe[]): UserRecipeRepoResult<Recipe[]> {
    try { this.port().setItem(USER_RECIPES_KEY, JSON.stringify(envelope.parse({ version: 1, recipes }))); return { ok: true, value: recipes }; }
    catch { return { ok: false, message: "沒有存成功，請再試一次。" }; }
  }
  /** 新的放最前面；改過的也移到最前面。 */
  save(recipe: Recipe): UserRecipeRepoResult<Recipe[]> {
    const read = this.list(); if (!read.ok) return read;
    return this.write([recipe, ...read.value.filter(item => item.id !== recipe.id)]);
  }
  remove(id: string): UserRecipeRepoResult<Recipe[]> {
    const read = this.list(); if (!read.ok) return read;
    return this.write(read.value.filter(item => item.id !== id));
  }
}
