import { LocalBeanRepository } from "@/repositories/local-bean-repository";
import type { Brew } from "@/domain";
import { brewPersistenceSchema } from "@/data/local-brew-schema";
import { isAnalysisOutdated } from "@/domain";
import { mapRecommendationToSuggestedAdjustment } from "@/domain/suggested-plan";
import { applyBrewAdjustment, synchronizePreparation, isValidPreparation, type BrewPreparation } from "@/domain/brew-preparation";
import type { BrewRepository } from "@/repositories/brew-repository";
import { LocalBrewPreparationRepository } from "@/repositories/local-brew-preparation-repository";
import { isFreeBrew } from "@/domain/free-brew";
import { createUniqueId } from "./brew-factory";

export class BrewPreparationService {
  constructor(private readonly brews: BrewRepository, private readonly preparations: LocalBrewPreparationRepository,
    private readonly id: () => string = createUniqueId, private readonly now: () => string = () => new Date().toISOString(), private readonly beans = new LocalBeanRepository()) {}
  load(input: { sourceBrewId?: string; recommendationId?: string; preparationId?: string }) {
    const migrated = this.preparations.migrate(); if (!migrated.ok) return migrated;
    if (input.preparationId) {
      const entry = migrated.value.entries.find(item => item.id === input.preparationId);
      return entry ? { ok: true as const, value: structuredClone(entry), outdated: false } : { ok: false as const, message: "找不到準備紀錄。" };
    }
    const read = this.brews.getById(input.sourceBrewId ?? "");
    if (!read.ok) return { ok: false as const, message: read.message };
    if (!read.value || read.value.executionStatus !== "completed") return { ok: false as const, message: "請從已完成的 Brew 開始。" };
    const brew = read.value;
    if (isFreeBrew(brew)) return { ok: false as const, message: "這杯是自己沖的，沒有配方可以照。" };
    let value: BrewPreparation = { ...(brew.beanId && {beanId:brew.beanId}), snapshot: structuredClone(brew.recipeSnapshot), plan: structuredClone(brew.brewPlan), sourceBrewId: brew.id, appliedAdjustment: null };
    if (input.recommendationId) {
      const analysis = brew.analysis, recommendation = analysis?.result.recommendations.find(item => item.id === input.recommendationId);
      if (!analysis || !recommendation) return { ok: false as const, message: "找不到這條建議。" };
      const mapped = mapRecommendationToSuggestedAdjustment(recommendation, brew.recipeSnapshot, this.id);
      if (!mapped.ok) return { ok: false as const, message: mapped.reason };
      try { value = applyBrewAdjustment(value, { adjustment: mapped.adjustment, sourceAnalysisId: analysis.id, sourceRecommendationId: recommendation.id,
        sourceFingerprint: analysis.sourceFingerprint, analysisGeneratedAt: analysis.generatedAt, rationale: recommendation.rationale, confidence: recommendation.confidence, evidence: recommendation.evidence }); }
      catch { return { ok: false as const, message: "這條建議無法安全套用。" }; }
    }
    return { ok: true as const, value, outdated: !!input.recommendationId && isAnalysisOutdated(brew) };
  }
  create(seed: BrewPreparation, sourcePreparationId?: string) {
    if (sourcePreparationId) {
      const read = this.preparations.read();
      if (!read.ok) return read;
      if (!read.value.entries.some(entry => entry.id === sourcePreparationId)) return { ok: false as const, message: "找不到準備紀錄，請返回 Journal。" };
    }
    const normalized = synchronizePreparation(seed), at = this.now();
    if(normalized.beanId){const catalog=this.beans.read();if(!catalog.ok || !catalog.value.beans.some(bean=>bean.id===normalized.beanId && !bean.deletedAt))delete normalized.beanId;}
    if (!isValidPreparation(normalized)) return { ok: false as const, message: "請檢查沖煮參數與階段秒數。" };
    const draft: Brew = { ...(normalized.beanId && {beanId:normalized.beanId}), id: this.id(), ...(sourcePreparationId && { sourcePreparationId }), sourceRecipeId: normalized.plan.sourceRecipeId, sourceType: seed.sourceBrewId ? "previous_brew" : "recipe", sourceBrewId: seed.sourceBrewId ?? undefined,
      ...(seed.sourceBrewId || seed.appliedAdjustment ? { appliedAdjustment: normalized.appliedAdjustment } : {}), suggestedPlanHandoff: null, brewPlan: { ...normalized.plan, id: this.id(), createdAt: at },
      recipeSnapshot: { ...normalized.snapshot, createdAt: at }, executionStatus: "not_started", recordStatus: "draft", feedbackStatus: "not_requested",
      analysisStatus: "not_requested", analysis: null, analysisAttempt: null, currentStageOrder: 0, currentStageStartedAt: null, stageResults: [],
      actualTotalTimeSeconds: null, actualTotalWater: null, startedAt: null, completedAt: null, pausedAt: null, accumulatedPauseSeconds: 0,
      flavorFeedback: null, recordDetails: null, createdAt: at, updatedAt: at };
    const parsed = brewPersistenceSchema.safeParse(draft);
    if (!parsed.success) return { ok: false as const, message: "請檢查沖煮參數。" };
    return this.brews.createDraft(parsed.data);
  }
  /** 還沒開始的這杯：從草稿讀出準備畫面要用的 seed。 */
  loadDraft(brewId: string) {
    const read = this.brews.getById(brewId);
    if (!read.ok && !read.value) return { ok: false as const, message: read.message };
    const brew = read.value;
    if (!brew) return { ok: false as const, code: "missing" as const, message: "找不到這杯。" };
    const seed: BrewPreparation = { ...(brew.beanId && { beanId: brew.beanId }), snapshot: structuredClone(brew.recipeSnapshot), plan: structuredClone(brew.brewPlan), sourceBrewId: null, appliedAdjustment: null };
    return { ok: true as const, brew, seed };
  }

  /** 回到準備改好再開始：把整份準備（豆子、研磨刻度、配件、每段注水…）寫回同一杯草稿。已經開始的杯子不能改。 */
  updateDraft(brewId: string, seed: BrewPreparation) {
    const read = this.brews.getById(brewId);
    if (!read.ok && !read.value) return { ok: false as const, message: read.message };
    const brew = read.value;
    if (!brew) return { ok: false as const, message: "找不到這杯。" };
    if (brew.executionStatus !== "not_started") return { ok: false as const, message: "這杯已經開始了，不能再改準備。" };
    const normalized = synchronizePreparation(seed), at = this.now();
    if (normalized.beanId) { const catalog = this.beans.read(); if (!catalog.ok || !catalog.value.beans.some(bean => bean.id === normalized.beanId && !bean.deletedAt)) delete normalized.beanId; }
    if (!isValidPreparation(normalized)) return { ok: false as const, message: "請檢查沖煮參數與階段秒數。" };
    const updated: Brew = { ...brew, ...(normalized.beanId && { beanId: normalized.beanId }), sourceRecipeId: normalized.plan.sourceRecipeId,
      brewPlan: { ...normalized.plan, id: brew.brewPlan.id, createdAt: brew.brewPlan.createdAt }, recipeSnapshot: { ...normalized.snapshot, createdAt: at }, updatedAt: at };
    if (!normalized.beanId) delete updated.beanId;
    const parsed = brewPersistenceSchema.safeParse(updated);
    if (!parsed.success) return { ok: false as const, message: "請檢查沖煮參數。" };
    return this.brews.updateDraft(parsed.data);
  }
}
