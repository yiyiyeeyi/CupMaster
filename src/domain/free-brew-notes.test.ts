import { describe, expect, it } from "vitest";
import { brewPersistenceSchema } from "@/data/local-brew-schema";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { BrewService } from "@/application/brew-service";
import { finishFreeBrew, saveFreeBrewNotes, startFreeBrew } from "@/application/free-brew";
import { buildBrewAnalysisInput } from "./brew-analysis";
import { brewRecordDetailsSchema } from "./schemas";
import { approximateGrind, emptyFreeBrewNotes, fineDetails, freeBrewDetails, freeBrewNotesFrom, lastCup, movePour, pourCount, pourPlan, withMethod, type FreeBrewNotes } from "./free-brew-notes";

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
const full: FreeBrewNotes = { bean: { id: "bean-1", name: "衣索比亞" }, dose: 20, water: 300, temperature: 92, grindSize: "中細", grinderSetting: "C40 24 格", dripper: "V60", filter: "無漂白", method: "三段式",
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
  it("keeps written pours when the count stays the same, and starts over when it changes", () => {
    expect(withMethod(full, "分 3 次").pours).toEqual(full.pours);
    expect(withMethod(full, "四六法").pours).toEqual([]);
    expect(withMethod(full, null).pours).toEqual([]);
  });
  it.each([["三段式", 3], ["四六法", 5], ["一次倒完", 1], ["中間慢慢倒", 0], ["4 段", 4], ["分四次", 4], ["兩段式", 2], ["隨便倒", 0], ["99 段", 0], [null, 0]])("counts the pours of %s", (method, count) => expect(pourCount(method)).toBe(count));
  it("only saves the pours that were moved, and remembers which one it was", () => {
    const start = { ...emptyFreeBrewNotes(), method: "三段式", water: 300 };
    expect(pourPlan(start, null).map(pour => [pour.startSeconds, pour.toGrams, pour.own])).toEqual([[0, 50, false], [40, 175, false], [80, 300, false]]);
    const moved = movePour(start, null, 1, 46, 223);
    expect(moved.pours).toEqual([{ startSeconds: null, toGrams: null }, { startSeconds: 45, toGrams: 225 }, { startSeconds: null, toGrams: null }]);
    expect(fineDetails(moved)).toBe("0:45 倒到 225 克");
    const cup = brew(new LocalBrewRepository(new MemoryStorage()), 0, moved);
    expect(cup.recordDetails?.pouring?.pours).toEqual(moved.pours.slice(0, 2));
    expect(pourPlan(freeBrewNotesFrom(cup), null)).toEqual(pourPlan(moved, null));
  });
  it("never lets a pour pass the ones around it, even after the water changes", () => {
    const start = { ...emptyFreeBrewNotes(), method: "三段式", water: 300 };
    expect(movePour(start, null, 1, 999, 999).pours[1]).toEqual({ startSeconds: 65, toGrams: 295 });
    expect(movePour(start, null, 0, 50, -20).pours[0]).toEqual({ startSeconds: 0, toGrams: 5 });
    const plan = pourPlan({ ...movePour(start, null, 1, 40, 225), water: 100 }, null).map(pour => pour.toGrams);
    expect([...plan].sort((a, b) => a - b)).toEqual(plan);
    expect(pourPlan({ ...start, method: "隨便倒" }, null)).toEqual([]);
  });
  it("gives a rough grind only for grinders it knows", () => {
    expect(approximateGrind("C40 24 格")).toBe("中");
    expect(approximateGrind("comandante c40 20")).toBe("中細");
    expect(approximateGrind("C2 24")).toBe("粗");
    expect(approximateGrind("Ode 5")).toBeNull();
    expect(approximateGrind("C40")).toBeNull();
  });
  it("shows the small line only for what was written", () => {
    expect(fineDetails(emptyFreeBrewNotes())).toBe("");
    expect(fineDetails({ ...emptyFreeBrewNotes(), grinderSetting: "C40 24 格" })).toBe("");
    expect(fineDetails(full)).toBe("C40 24 格，無漂白濾紙，倒到 60 克，0:40 開始倒");
    expect(fineDetails({ ...emptyFreeBrewNotes(), filter: "金屬濾網" })).toBe("金屬濾網");
  });
  it("offers the latest known value of each kind, and the chosen cup first", () => {
    const repository = new LocalBrewRepository(new MemoryStorage()), first = brew(repository, 0, full);
    brew(repository, 10, { ...emptyFreeBrewNotes(), dose: 16 });
    const cups = new BrewService(repository).listJournalEntries().value ?? [];
    expect(lastCup(cups)).toEqual({ bean: "衣索比亞", dose: 16, water: 300, temperature: 92, grindSize: "中細", dripper: "V60", method: "三段式" });
    expect(lastCup(cups, first.id).dose).toBe(20);
    expect(lastCup([])).toEqual({ bean: null, dose: null, water: null, temperature: null, grindSize: null, dripper: null, method: null });
  });
});
