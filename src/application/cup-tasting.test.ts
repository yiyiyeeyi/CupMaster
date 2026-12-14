import { describe, expect, it } from "vitest";
import { createBrewDraft, createQuickPrepareDefaults } from "./brew-factory";
import { BrewService } from "./brew-service";
import { recipeFixtures } from "@/data/fixtures/recipes";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { cooledLine, guidedDiary, guidedWords, type GuidedTasting } from "@/domain/cup-tasting";
import { nextTryFromFeedback } from "@/domain/quick-tasting";

class MemoryStorage { values = new Map<string, string>(); getItem(key: string) { return this.values.get(key) ?? null; } setItem(key: string, value: string) { this.values.set(key, value); } }
const recipe = recipeFixtures[0], at = "2026-12-09T08:00:00.000Z";
function setup(finish = true) {
  const repository = new LocalBrewRepository(new MemoryStorage());
  repository.createDraft(createBrewDraft(recipe, createQuickPrepareDefaults(recipe), { now: () => at, createId: () => "cup" }));
  const service = new BrewService(repository, { now: () => at });
  if (finish) { service.startBrewSession("cup"); for (let index = 0; index < recipe.currentVersion.steps.length; index++) service.completeCurrentStage("cup", index, true); }
  return { repository, service };
}
const guided: GuidedTasting = { smell: { words: ["花香", "水果"] }, sip: { words: ["甜甜的", "柑橘"], note: "像橘子汽水" }, after: { words: ["很乾淨"] }, like: { words: ["很喜歡"] } };

describe("慢慢品", () => {
  it("maps picked words onto flavor fields and keeps the original picks", () => {
    const { service } = setup();
    const result = service.saveGuidedTasting("cup", guided);
    expect(result.ok).toBe(true);
    const feedback = result.ok ? result.value.flavorFeedback : null;
    expect(feedback?.flavorNotes).toEqual(["floral", "citrus"]);
    expect(feedback?.tasteTags).toEqual(["sweet", "clean"]);
    expect(feedback?.overallImpression).toBe("liked");
    expect(feedback?.freeformNotes).toBe("像橘子汽水");
    expect(guidedWords(feedback?.guided)).toEqual(["花香", "水果", "甜甜的", "柑橘", "很乾淨"]);
    expect(result.ok && result.value.feedbackStatus).toBe("completed");
  });
  it("rejects words that are not in that step and writes nothing when empty", () => {
    const { service } = setup();
    expect(service.saveGuidedTasting("cup", { ...guided, smell: { words: ["很乾淨" as "花香"] } }).ok).toBe(false);
    const empty = service.saveGuidedTasting("cup", { smell: { words: [] }, sip: { words: [] }, after: { words: [] }, like: { words: [] } });
    expect(empty.ok && empty.value.flavorFeedback).toBeNull();
  });
  it("waits until the cup is finished", () => {
    const { service } = setup(false);
    expect(service.saveGuidedTasting("cup", guided)).toMatchObject({ ok: false, code: "invalid_execution_status" });
  });
});

describe("分次記", () => {
  it("keeps only rounds that have something, and takes the impression from the last liking", () => {
    const { service } = setup();
    const result = service.saveCupping("cup", { rounds: [
      { phase: "hot", at, intensity: { aroma: 12, acidity: 9 }, liking: 8 },
      { phase: "warm", at, intensity: {} },
      { phase: "cool", at, intensity: { sweetness: 10 }, liking: 5, note: "涼了變甜" },
    ] });
    expect(result.ok).toBe(true);
    const feedback = result.ok ? result.value.flavorFeedback : null;
    expect(feedback?.cupping?.rounds.map(round => round.phase)).toEqual(["hot", "cool"]);
    expect(feedback?.overallImpression).toBe("neutral");
  });
  it("refuses out-of-range scores and repeated phases", () => {
    const { service } = setup();
    expect(service.saveCupping("cup", { rounds: [{ phase: "hot", at, intensity: { aroma: 16 } }] }).ok).toBe(false);
    expect(service.saveCupping("cup", { rounds: [{ phase: "hot", at, intensity: {}, liking: 10 }] }).ok).toBe(false);
    expect(service.saveCupping("cup", { rounds: [{ phase: "hot", at, intensity: { aroma: 3 } }, { phase: "hot", at, intensity: { aroma: 4 } }] }).ok).toBe(false);
  });
  it("adds to an earlier one-line note instead of replacing it", () => {
    const { service } = setup();
    service.saveQuickTasting("cup", { text: "很順", words: ["甜"] });
    const result = service.saveCupping("cup", { rounds: [{ phase: "hot", at, intensity: { flavor: 7 } }] });
    const feedback = result.ok ? result.value.flavorFeedback : null;
    expect(feedback?.freeformNotes).toBe("很順");
    expect(feedback?.tasteTags).toEqual(["sweet"]);
    expect(feedback?.cupping?.rounds).toHaveLength(1);
  });
});

describe("涼了以後", () => {
  it("adds onto what was said while hot and steers the next cup", () => {
    const { service } = setup();
    service.saveGuidedTasting("cup", guided);
    const result = service.saveCooled("cup", { change: "sourer", note: "還是很好喝", at });
    expect(result.ok).toBe(true);
    const feedback = result.ok ? result.value.flavorFeedback : null;
    expect(feedback?.guided?.smell.words).toEqual(["花香", "水果"]);
    expect(feedback?.cooled && cooledLine(feedback.cooled)).toBe("變酸了。還是很好喝。");
    expect(nextTryFromFeedback(feedback).title).toBe("磨細一格就好");
  });
  it("needs a choice or a sentence", () => {
    const { service } = setup();
    expect(service.saveCooled("cup", { at }).ok).toBe(false);
  });
});

describe("慢慢品 2026-12-14：二選一與手寫日記", () => {
  const picked: GuidedTasting = { smell: { words: ["像水果"] }, sip: { words: ["亮亮的"] }, after: { words: ["一直留著"] }, cool: { words: ["更甜了"] }, like: { words: ["喜歡"], note: "想再沖一次" } };
  it("點過的選擇組成一句日記", () => {
    expect(guidedDiary(picked)).toBe("聞起來像水果，第一口亮亮的，尾巴一直留著，涼了更甜了。喜歡。");
    expect(guidedDiary({ smell: { words: [] }, sip: { words: [] }, after: { words: [] }, like: { words: [] } })).toBe("");
  });
  it("存得進去，涼了的選擇也算進風味", () => {
    const { service } = setup();
    const result = service.saveGuidedTasting("cup", picked);
    expect(result.ok).toBe(true);
    const feedback = result.ok ? result.value.flavorFeedback : null;
    expect(feedback?.guided?.cool?.words).toEqual(["更甜了"]);
    expect(feedback?.tasteTags).toEqual(expect.arrayContaining(["bright", "sweet"]));
  });
  it("涼了只能選一個", () => {
    const { service } = setup();
    expect(service.saveGuidedTasting("cup", { ...picked, cool: { words: ["更甜了", "變酸了"] } }).ok).toBe(false);
  });
});
