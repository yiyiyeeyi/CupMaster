import { describe, expect, it } from "vitest";
import { createBrewDraft, createQuickPrepareDefaults } from "./brew-factory";
import { BrewService } from "./brew-service";
import { recipeFixtures } from "@/data/fixtures/recipes";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { meSummary } from "@/domain/me-summary";
import type { Brew } from "@/domain";

class MemoryStorage { values = new Map<string, string>(); getItem(key: string) { return this.values.get(key) ?? null; } setItem(key: string, value: string) { this.values.set(key, value); } }
const recipe = recipeFixtures[0];
function cup(id: string, at: Date, words: string[] = [], bean?: string): Brew {
  const repository = new LocalBrewRepository(new MemoryStorage());
  repository.createDraft(createBrewDraft(recipe, { ...createQuickPrepareDefaults(recipe), ...(bean && { beanName: bean }) }, { now: () => at.toISOString(), createId: () => id }));
  const service = new BrewService(repository, { now: () => at.toISOString() });
  service.startBrewSession(id);
  for (let index = 0; index < recipe.currentVersion.steps.length; index++) service.completeCurrentStage(id, index, true);
  if (words.length) service.saveQuickTasting(id, { words });
  return repository.getById(id).value!;
}

describe("me summary", () => {
  const today = new Date(2026, 11, 20, 12);
  it("counts this month, says when you brew, and ranks your words and beans", () => {
    const brews = [cup("a", new Date(2026, 11, 3, 8, 10), ["甜", "花香"], "衣索比亞"), cup("b", new Date(2026, 11, 5, 9, 40), ["甜"], "衣索比亞"), cup("c", new Date(2026, 11, 6, 21), [], "肯亞"), cup("d", new Date(2026, 10, 28, 8), ["甜"])];
    const summary = meSummary(brews, today);
    expect(summary.monthCount).toBe(3);
    expect(summary.total).toBe(4);
    expect(summary.when).toBe("你多半在早上 8 點多沖第一杯。");
    expect(summary.words[0]).toEqual(["甜", 3]);
    expect(summary.favoriteBean).toEqual({ name: "衣索比亞", count: 2 });
  });
  it("stays empty without cups instead of inventing numbers", () => {
    expect(meSummary([], today)).toMatchObject({ monthCount: 0, when: null, words: [], favoriteBean: null, total: 0 });
  });
});
