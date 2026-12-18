import { describe, expect, it } from "vitest";
import { brewPersistenceSchema } from "@/data/local-brew-schema";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { BrewService } from "@/application/brew-service";
import { finishFreeBrew, saveFreeBrewNotes, startFreeBrew } from "@/application/free-brew";
import { buildBrewAnalysisInput } from "./brew-analysis";
import { brewRecordDetailsSchema } from "./schemas";
import { emptyFreeBrewNotes, freeBrewDetails, freeBrewNotesFrom, lastCup, withMethod, type FreeBrewNotes } from "./free-brew-notes";

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length() { return this.data.size; }
  clear() { this.data.clear(); }
  getItem(key: string) { return this.data.get(key) ?? null; }
  key(index: number) { return [...this.data.keys()][index] ?? null; }
  removeItem(key: string) { this.data.delete(key); }
  setItem(key: string, value: string) { this.data.set(key, value); }
}
const at = (minute: number) => ({ now: () => new Date(Date.UTC(2026, 11, 18, 8, minute)).toISOString() });
const full: FreeBrewNotes = { bean: { id: "bean-1", name: "衣索比亞" }, dose: 20, water: 300, temperature: 92, grindSize: "中細", grinderSetting: "C40 24 格", dripper: "V60", method: "三段式",
  pours: [{ startSeconds: 0, toGrams: 60 }, { startSeconds: 40, toGrams: null }], note: "水柱細一點" };
function brew(repository: LocalBrewRepository, minute: number, before: FreeBrewNotes) {
  const started = startFreeBrew(repository, at(minute), before);
  if (!started.ok) throw new Error(started.message);
  const done = finishFreeBrew(repository, started.value.id, at(minute + 1));
  if (!done.ok) throw new Error(done.message);
  return done.value;
}

describe("free brew notes", () => {
  it("writes nothing when nothing was touched", () => {
    expect(freeBrewDetails(emptyFreeBrewNotes())).toBeNull();
    const cup = brew(new LocalBrewRepository(new MemoryStorage()), 0, emptyFreeBrewNotes());
    expect(cup.recordDetails).toBeNull();
    expect(cup.beanId).toBeUndefined();
  });
  it("keeps what was written before the brew, through storage, until the sheet afterwards", () => {
    const cup = brew(new LocalBrewRepository(new MemoryStorage()), 0, full);
    expect(brewPersistenceSchema.safeParse(cup).success).toBe(true);
    expect(freeBrewNotesFrom(cup)).toEqual(full);
    expect(() => buildBrewAnalysisInput(cup)).not.toThrow();
  });
  it("clears what was cleared afterwards", () => {
    const repository = new LocalBrewRepository(new MemoryStorage()), cup = brew(repository, 0, full);
    const saved = saveFreeBrewNotes(repository, cup.id, { ...full, bean: null, water: null, method: null, pours: [] }, at(5));
    if (!saved.ok) throw new Error(saved.message);
    expect(saved.value.beanId).toBeUndefined();
    expect(freeBrewNotesFrom(saved.value)).toEqual({ ...full, bean: null, water: null, method: null, pours: [] });
    const empty = saveFreeBrewNotes(repository, cup.id, emptyFreeBrewNotes(), at(6));
    expect(empty.ok && empty.value.recordDetails).toBeNull();
  });
  it("drops empty pours and still reads records saved before pouring existed", () => {
    expect(freeBrewDetails({ ...emptyFreeBrewNotes(), pours: [{ startSeconds: null, toGrams: null }] })).toBeNull();
    const at0 = "2026-12-18T08:00:00.000Z";
    expect(brewRecordDetailsSchema.safeParse({ bean: null, equipment: { grinderSetting: "24" }, actualDoseGrams: 15, actualWaterGrams: null, actualTemperatureCelsius: null, notes: null, createdAt: at0, updatedAt: at0 }).success).toBe(true);
  });
  it("lays out blank pours for a method but never over written ones", () => {
    expect(withMethod(emptyFreeBrewNotes(), "四六法", true).pours).toHaveLength(5);
    expect(withMethod(emptyFreeBrewNotes(), "四六法", false).pours).toHaveLength(0);
    expect(withMethod(full, "四六法", true).pours).toEqual(full.pours);
  });
  it("offers the latest known value of each kind, and the chosen cup first", () => {
    const repository = new LocalBrewRepository(new MemoryStorage()), first = brew(repository, 0, full);
    brew(repository, 10, { ...emptyFreeBrewNotes(), dose: 16 });
    const cups = new BrewService(repository).listJournalEntries().value ?? [];
    expect(lastCup(cups)).toEqual({ bean: "衣索比亞", dose: 16, water: 300, temperature: 92, grindSize: "中細", method: "三段式" });
    expect(lastCup(cups, first.id).dose).toBe(20);
    expect(lastCup([])).toEqual({ bean: null, dose: null, water: null, temperature: null, grindSize: null, method: null });
  });
});
