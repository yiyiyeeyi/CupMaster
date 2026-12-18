import type { Brew, BrewPlan, BrewRecipeSnapshot } from "@/domain";
import { normalizeBrewRecordDetailsInput } from "@/domain/brew-record-details";
import { FREE_BREW_RECIPE_ID, FREE_BREW_TITLE } from "@/domain/free-brew";
import { freeBrewDetails, type FreeBrewNotes } from "@/domain/free-brew-notes";
import type { BrewRepository } from "@/repositories/brew-repository";
import { createUniqueId, type FactoryDependencies } from "./brew-factory";
import { BrewService, type BrewOperationResult } from "./brew-service";

/** 沒有配方的一杯：只有一段、沒有目標。儲存格式要求有數字的欄位放 0（＝沒有），不放看起來像真的數字。 */
export function createFreeBrewDraft(dependencies: FactoryDependencies = {}): Brew {
  const now = dependencies.now?.() ?? new Date().toISOString(), id = dependencies.createId ?? createUniqueId;
  const none = { value: 0, recipeDefault: 0, source: "recipe_default" as const }, noText = { value: "", recipeDefault: "", source: "recipe_default" as const };
  const only = { id: "free", order: 0, title: FREE_BREW_TITLE, targetWaterGrams: 0, instruction: "" };
  const snapshot: BrewRecipeSnapshot = {
    sourceRecipeId: FREE_BREW_RECIPE_ID, sourceRecipeVersion: 1, recipeType: "personal", title: FREE_BREW_TITLE, description: "", method: "pour_over", author: "",
    doseGrams: { ...none }, totalWaterGrams: { ...none }, temperatureCelsius: { ...none }, dripper: { ...noText }, ratio: 1,
    expectedTimeSeconds: { value: 1, source: "recipe_default" }, steps: [{ ...only }], userOverrides: {}, createdAt: now,
  };
  const plan: BrewPlan = {
    id: id(), sourceRecipeId: FREE_BREW_RECIPE_ID, sourceRecipeVersion: 1, recipeTitle: FREE_BREW_TITLE, method: "pour_over",
    coffeeDose: { ...none }, waterTotal: { ...none }, waterTemperature: { ...none }, ratio: 1, dripper: { ...noText }, expectedTotalTime: 1,
    stages: [{ ...only }], createdAt: now,
  };
  return {
    id: id(), sourceRecipeId: FREE_BREW_RECIPE_ID, sourceType: "manual", suggestedPlanHandoff: null, brewPlan: plan, recipeSnapshot: snapshot,
    executionStatus: "not_started", recordStatus: "draft", feedbackStatus: "not_requested", analysisStatus: "not_requested", analysis: null, analysisAttempt: null,
    currentStageOrder: 0, currentStageStartedAt: null, stageResults: [], actualTotalTimeSeconds: null, actualTotalWater: null, startedAt: null, completedAt: null,
    pausedAt: null, accumulatedPauseSeconds: 0, flavorFeedback: null, recordDetails: null, createdAt: now, updatedAt: now,
  };
}

/** 按「開始」才建立這一杯，所以打開畫面又離開不會留下東西。 */
export function startFreeBrew(repository: BrewRepository, dependencies: FactoryDependencies = {}, notes?: FreeBrewNotes): BrewOperationResult {
  const draft = createFreeBrewDraft(dependencies), details = notes && freeBrewDetails(notes), written = details ? normalizeBrewRecordDetailsInput(details) : null;
  // 開始前寫的先跟著這一杯存起來，重新整理也還在
  const created = repository.createDraft({ ...draft, ...(notes?.bean?.id && { beanId: notes.bean.id }), ...(written && { recordDetails: { ...written, createdAt: draft.createdAt, updatedAt: draft.createdAt } }) });
  if (!created.ok) return { ok: false, code: "persistence_failed", message: created.message };
  return new BrewService(repository, { now: dependencies.now }).startBrewSession(created.value.id);
}

/** 沖完了：暫停中也可以直接結束（暫停的時間不算）。 */
export function finishFreeBrew(repository: BrewRepository, brewId: string, dependencies: FactoryDependencies = {}): BrewOperationResult {
  const service = new BrewService(repository, { now: dependencies.now }), read = repository.getById(brewId);
  if (read.ok && read.value?.executionStatus === "paused") { const resumed = service.resumeBrewSession(brewId); if (!resumed.ok) return resumed; }
  return service.completeCurrentStage(brewId, 0, true);
}

/** 沖完那張表按下去：豆子連到豆櫃那一包，其他寫進這杯的紀錄；清掉的格子就真的清掉。 */
export function saveFreeBrewNotes(repository: BrewRepository, brewId: string, notes: FreeBrewNotes, dependencies: FactoryDependencies = {}): BrewOperationResult {
  const read = repository.getById(brewId), beanId = notes.bean?.id ?? undefined;
  if (read.ok && read.value && read.value.beanId !== beanId) {
    const next: Brew = { ...read.value, beanId };
    if (!beanId) delete next.beanId;
    const linked = repository.updateDraft(next);
    if (!linked.ok) return { ok: false, code: "persistence_failed", message: linked.message };
  }
  return new BrewService(repository, { now: dependencies.now }).upsertBrewRecordDetails(brewId, freeBrewDetails(notes) ?? {});
}
