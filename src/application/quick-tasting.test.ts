import { describe, expect, it } from "vitest";
import { createBrewDraft, createQuickPrepareDefaults } from "./brew-factory";
import { BrewService } from "./brew-service";
import { recipeFixtures } from "@/data/fixtures/recipes";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { cupHeadline, quickNextTry, quickTasteWordsFrom, quickTastingFields } from "@/domain/quick-tasting";

class MemoryStorage { values = new Map<string, string>(); getItem(key: string) { return this.values.get(key) ?? null; } setItem(key: string, value: string) { this.values.set(key, value); } }
const recipe = recipeFixtures[0];
function completed() {
  const repository = new LocalBrewRepository(new MemoryStorage());
  repository.createDraft(createBrewDraft(recipe, createQuickPrepareDefaults(recipe), { now: () => "2026-07-18T01:00:00.000Z", createId: () => "brew-1" }));
  const service = new BrewService(repository, { now: () => "2026-07-18T01:00:10.000Z", createId: () => "fb-1" });
  service.startBrewSession("brew-1");
  for (let index = 0; index < recipe.currentVersion.steps.length; index++) service.completeCurrentStage("brew-1", index, true);
  return { repository, service };
}

describe("quick tasting words", () => {
  it("maps words onto existing flavor fields", () => {
    expect(quickTastingFields(["水蜜桃", "甜", "明亮", "有點苦", "不存在"])).toEqual({ flavorNotes: ["stone_fruit"], tasteTags: ["sweet", "bright", "bitter"] });
    expect(quickTasteWordsFrom({ flavorNotes: ["chocolate"], tasteTags: ["smooth"] })).toEqual(["順口", "可可"]);
  });
  it("headline prefers the spoken sentence, then words, then a quiet default", () => {
    expect(cupHeadline("很甜，像水蜜桃", [])).toBe("很甜");
    expect(cupHeadline("", ["甜", "花香", "乾淨"])).toBe("甜、花香的一杯。");
    expect(cupHeadline(undefined, [])).toBe("今天就安安靜靜地喝完了。");
  });
  it("next try changes one thing based only on what the user said", () => {
    expect(quickNextTry(["有點酸"]).title).toBe("下次磨細一格");
    expect(quickNextTry(["有點苦"]).title).toBe("下次磨粗一格");
    expect(quickNextTry(["甜"]).title).toBe("照這樣再沖一次");
  });
});

describe("BrewService.saveQuickTasting", () => {
  it("saves text and words without requiring stars", () => {
    const { repository, service } = completed();
    const result = service.saveQuickTasting("brew-1", { text: "  很甜，尾巴乾淨 ", words: ["甜", "可可"] });
    expect(result.ok).toBe(true);
    const brew = repository.getById("brew-1").value!;
    expect(brew.feedbackStatus).toBe("completed");
    expect(brew.flavorFeedback).toMatchObject({ freeformNotes: "很甜，尾巴乾淨", flavorNotes: ["chocolate"], tasteTags: ["sweet"] });
    expect(brew.flavorFeedback?.stars).toBeUndefined();
  });
  it("writes nothing when there is nothing to say", () => {
    const { repository, service } = completed();
    const before = repository.getById("brew-1").value!;
    expect(service.saveQuickTasting("brew-1", { text: " ", words: [] }).ok).toBe(true);
    expect(repository.getById("brew-1").value).toEqual(before);
  });
  it("keeps stars from an earlier detailed rating", () => {
    const { repository, service } = completed();
    expect(service.upsertFlavorFeedback("brew-1", { stars: 4, flavorNotes: [] }).ok).toBe(true);
    service.saveQuickTasting("brew-1", { words: ["花香"] });
    expect(repository.getById("brew-1").value!.flavorFeedback).toMatchObject({ stars: 4, flavorNotes: ["floral"] });
  });
  it("refuses a brew that is not finished", () => {
    const repository = new LocalBrewRepository(new MemoryStorage());
    repository.createDraft(createBrewDraft(recipe, createQuickPrepareDefaults(recipe), { now: () => "2026-07-18T01:00:00.000Z", createId: () => "brew-2" }));
    expect(new BrewService(repository).saveQuickTasting("brew-2", { words: ["甜"] })).toMatchObject({ ok: false, code: "invalid_execution_status" });
  });
});
