import { z } from "zod";

export const SAVED_RECIPES_KEY = "cupmaster:saved-recipes";
const savedRecipeSchema = z.object({ recipeId: z.string().min(1).max(180), title: z.string().min(1).max(120), byline: z.string().max(200), savedAt: z.string() });
const envelope = z.object({ version: z.literal(1), recipes: z.array(savedRecipeSchema) });
export type SavedRecipe = z.infer<typeof savedRecipeSchema>;
type Port = Pick<Storage, "getItem" | "setItem">;
export type SavedRecipeResult<T> = { ok: true; value: T } | { ok: false; message: string };

/** 配方頁右上角「存起來」：只記住是哪個配方，在「我」的收藏找得到。 */
export class LocalSavedRecipeRepository {
  constructor(private readonly storage?: Port, private readonly now = () => new Date().toISOString()) {}
  private port() { const value = this.storage ?? (typeof window !== "undefined" ? window.localStorage : null); if (!value) throw Error("storage"); return value; }
  list(): SavedRecipeResult<SavedRecipe[]> {
    try { const raw = this.port().getItem(SAVED_RECIPES_KEY); return { ok: true, value: raw ? envelope.parse(JSON.parse(raw)).recipes : [] }; }
    catch { return { ok: false, message: "無法讀取收藏。" }; }
  }
  has(recipeId: string) { const read = this.list(); return read.ok && read.value.some(item => item.recipeId === recipeId); }
  private write(recipes: SavedRecipe[]): SavedRecipeResult<SavedRecipe[]> {
    try { this.port().setItem(SAVED_RECIPES_KEY, JSON.stringify(envelope.parse({ version: 1, recipes }))); return { ok: true, value: recipes }; }
    catch { return { ok: false, message: "沒有存成功，請再試一次。" }; }
  }
  save(recipe: Omit<SavedRecipe, "savedAt">): SavedRecipeResult<SavedRecipe[]> {
    const read = this.list(); if (!read.ok) return read;
    return this.write([{ ...recipe, savedAt: this.now() }, ...read.value.filter(item => item.recipeId !== recipe.recipeId)]);
  }
  remove(recipeId: string): SavedRecipeResult<SavedRecipe[]> {
    const read = this.list(); if (!read.ok) return read;
    return this.write(read.value.filter(item => item.recipeId !== recipeId));
  }
}
