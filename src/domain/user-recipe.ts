import { recipeSchema } from "./schemas";
import type { Recipe } from "./types";

/** 自己的配方 id 都以 my- 開頭，跟官方配方分開（官方配方頁找不到它們）。 */
export const USER_RECIPE_PREFIX = "my-";
export const isUserRecipeId = (id: string | null | undefined) => !!id && id.startsWith(USER_RECIPE_PREFIX);

export interface UserRecipePour { id: string; title: string; targetWaterGrams: number; durationSeconds: number }
/** 編輯中的「我的配方」：配方不綁豆子，沖的時候再選。 */
export interface UserRecipeDraft {
  title: string;
  dripper: string;
  doseGrams: number;
  totalWaterGrams: number;
  temperatureCelsius: number;
  grindDescription: string;
  note: string;
  /** targetWaterGrams 是累計的；最後一段等於總水量 */
  pours: UserRecipePour[];
}

export type UserRecipeResult = { ok: true; value: Recipe } | { ok: false; message: string };

const POUR_TITLES = ["Bloom", "Pour 2", "Pour 3", "Pour 4", "Pour 5", "Pour 6", "Pour 7", "Pour 8"];

/** 新配方從一個現有的配方開始（沒有就給一個兩段的起點），數字之後都能改。 */
export function userRecipeDraft(from?: Recipe | null): UserRecipeDraft {
  if (!from) return {
    title: "", dripper: "V60 02", doseGrams: 15, totalWaterGrams: 240, temperatureCelsius: 92, grindDescription: "中細", note: "",
    pours: [{ id: "p1", title: "Bloom", targetWaterGrams: 40, durationSeconds: 40 }, { id: "p2", title: "Pour 2", targetWaterGrams: 240, durationSeconds: 120 }],
  };
  const v = from.currentVersion;
  return {
    title: from.type === "personal" ? v.title : "", dripper: v.dripper, doseGrams: v.doseGrams, totalWaterGrams: v.totalWaterGrams,
    temperatureCelsius: v.temperatureCelsius, grindDescription: v.grindDescription, note: from.type === "personal" && v.description !== "我的配方" ? v.description : "",
    pours: [...v.steps].sort((a, b) => a.order - b.order).map(step => ({ id: step.id, title: step.title, targetWaterGrams: step.targetWaterGrams, durationSeconds: step.durationSeconds ?? 30 })),
  };
}

/** 照總水量重新分配每段：比例不變，最後一段一定等於總水量。 */
export function scalePours(pours: UserRecipePour[], totalWaterGrams: number): UserRecipePour[] {
  const last = pours[pours.length - 1]?.targetWaterGrams ?? totalWaterGrams;
  if (!last) return pours;
  return pours.map((pour, index) => ({ ...pour, targetWaterGrams: index === pours.length - 1 ? totalWaterGrams : Math.round(pour.targetWaterGrams / last * totalWaterGrams) }));
}

/** 檢查並做成一個 Recipe；existing 有值就是改那一個（版本加一）。 */
export function buildUserRecipe(draft: UserRecipeDraft, now: string, id: string, existing?: Recipe | null): UserRecipeResult {
  const title = draft.title.trim();
  if (!title) return { ok: false, message: "幫這個配方取個名字。" };
  if (title.length > 40) return { ok: false, message: "名字太長了，40 個字以內。" };
  if (!draft.dripper.trim()) return { ok: false, message: "選一個濾杯。" };
  if (!(draft.totalWaterGrams > draft.doseGrams)) return { ok: false, message: "水要比粉多。" };
  if (draft.pours.length < 1) return { ok: false, message: "至少要有一段注水。" };
  const pours = scalePours(draft.pours, draft.totalWaterGrams);
  for (let index = 1; index < pours.length; index += 1) if (pours[index].targetWaterGrams <= pours[index - 1].targetWaterGrams) return { ok: false, message: `第 ${index + 1} 段要比前一段多。` };
  const recipeId = existing?.id ?? id, version = existing ? existing.currentVersion.version + 1 : 1;
  const parsed = recipeSchema.safeParse({
    id: recipeId, type: "personal", ...(existing?.parentRecipeId && { parentRecipeId: existing.parentRecipeId }),
    currentVersion: {
      id: `${recipeId}-v${version}`, recipeId, version, title, description: draft.note.trim() || "我的配方", method: "pour_over", author: "我",
      doseGrams: draft.doseGrams, totalWaterGrams: draft.totalWaterGrams, temperatureCelsius: draft.temperatureCelsius,
      grindDescription: draft.grindDescription.trim() || "—", dripper: draft.dripper.trim(),
      expectedTimeSeconds: Math.max(1, pours.reduce((sum, pour) => sum + pour.durationSeconds, 0)),
      difficulty: "easy", roastSuitability: ["medium"], createdAt: now,
      steps: pours.map((pour, index) => ({
        id: `${recipeId}-v${version}-step-${index + 1}`, order: index + 1, title: POUR_TITLES[index] ?? `Pour ${index + 1}`,
        targetWaterGrams: pour.targetWaterGrams, durationSeconds: pour.durationSeconds, instruction: index === 0 ? `悶蒸，倒到 ${pour.targetWaterGrams} g` : `倒到 ${pour.targetWaterGrams} g`,
      })),
    },
  });
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, message: "這個配方的數字有問題，再看一下。" };
}

/** 跟帳號同步用：配方本身，或刪掉後留下的墓碑。 */
export type UserRecipeSyncRecord = { id: string; recipe: Recipe | null; deletedAt: string | null };
/** 較晚修改者勝：刪掉看刪掉的時間，不然看這一版存下的時間。 */
export const userRecipeStamp = (record: UserRecipeSyncRecord) => record.deletedAt ?? record.recipe?.currentVersion.createdAt ?? "";
