import { describe, expect, it } from "vitest";
import type { Brew } from "@/domain";
import { brewPersistenceSchema } from "@/data/local-brew-schema";
import { brewAgainHref, brewNumbers, isFreeBrew } from "@/domain/free-brew";
import { beanStarter, cupTrail } from "@/domain/bean-starter";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { recipeFixtures } from "@/data/fixtures/recipes";
import { BrewService } from "./brew-service";
import { createBrewDraft, createQuickPrepareDefaults } from "./brew-factory";
import { createFreeBrewDraft, finishFreeBrew, startFreeBrew } from "./free-brew";
import { resolveQuickPreparation } from "./quick-preparation";

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length() { return this.data.size; }
  clear() { this.data.clear(); }
  getItem(key: string) { return this.data.get(key) ?? null; }
  key(index: number) { return [...this.data.keys()][index] ?? null; }
  removeItem(key: string) { this.data.delete(key); }
  setItem(key: string, value: string) { this.data.set(key, value); }
}
const at = (seconds: number) => ({ now: () => new Date(Date.UTC(2026, 11, 18, 8, 0, seconds)).toISOString() });
function brewed() {
  const repository = new LocalBrewRepository(new MemoryStorage());
  const started = startFreeBrew(repository, at(0));
  if (!started.ok) throw new Error(started.message);
  new BrewService(repository, at(60)).pauseBrewSession(started.value.id);
  const done = finishFreeBrew(repository, started.value.id, at(90));
  if (!done.ok) throw new Error(done.message);
  return { repository, brew: done.value };
}

describe("free brew", () => {
  it("is valid in storage and has no numbers of its own", () => {
    const draft = createFreeBrewDraft(at(0));
    expect(brewPersistenceSchema.safeParse(draft).success).toBe(true);
    expect(isFreeBrew(draft)).toBe(true);
    expect(brewNumbers(draft)).toEqual({ dose: null, water: null, temperature: null });
  });
  it("can be finished while paused, without counting the pause", () => {
    const { brew } = brewed();
    expect(brew.executionStatus).toBe("completed");
    expect(brew.recordStatus).toBe("saved");
    expect(brew.actualTotalTimeSeconds).toBe(60);
  });
  it("shows only the numbers that were filled in afterwards", () => {
    const { repository, brew } = brewed();
    const saved = new BrewService(repository, at(120)).upsertBrewRecordDetails(brew.id, { actualDoseGrams: 16 });
    expect(saved.ok && brewNumbers(saved.value)).toEqual({ dose: 16, water: null, temperature: null });
  });
  it("is never used as a recipe for the next cup", () => {
    const { brew } = brewed(), recipe = recipeFixtures[0];
    const seed = resolveQuickPreparation([brew], recipeFixtures);
    expect(seed?.sourceBrewId).toBeNull();
    expect(seed?.snapshot.doseGrams.value).toBeGreaterThan(0);
    expect(brewAgainHref(brew)).toBe("/brew/free");
    const rated: Brew = { ...brew, flavorFeedback: { id: "f", brewId: brew.id, stars: 5, flavorNotes: [], createdAt: brew.createdAt, updatedAt: brew.updatedAt } };
    const current = createBrewDraft(recipe, createQuickPrepareDefaults(recipe)).recipeSnapshot;
    expect(beanStarter({}, [rated], current, null)).toBeNull();
    expect(cupTrail([rated])[0].params).toBe("");
  });
});
