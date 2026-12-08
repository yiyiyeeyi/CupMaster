import { describe, expect, it } from "vitest";
import { createBrewDraft, createQuickPrepareDefaults } from "./brew-factory";
import { BrewService } from "./brew-service";
import { recipeFixtures } from "@/data/fixtures/recipes";
import { LOCAL_BREW_VERSION, brewPersistenceSchema } from "@/data/local-brew-schema";
import { LocalBrewRepository, LOCAL_BREW_KEY } from "@/repositories/local-brew-repository";
import { migrateLegacyEquipmentGrind, normalizeBrewRecordDetailsInput, recordedGrind } from "@/domain/brew-record-details";
import { parseLegacyGrindSetting } from "@/domain/grinders";
import { fromBrewRow, toBrewInsert } from "@/infrastructure/cloud/mappers/brew-mapper";
import type { Brew, BrewEquipmentDetails } from "@/domain";

class MemoryStorage { values = new Map<string, string>(); writes = 0; fail = false; getItem(key: string) { return this.values.get(key) ?? null; } setItem(key: string, value: string) { if (this.fail) throw Error("quota"); this.writes++; this.values.set(key, value); } }
const at = "2026-11-20T00:00:00.000Z", userId = "11111111-1111-4111-8111-111111111111";
function brewWith(equipment: BrewEquipmentDetails | null, id = "cup"): Brew {
  const recipe = recipeFixtures[0];
  const brew = createBrewDraft(recipe, createQuickPrepareDefaults(recipe), { now: () => at, createId: () => id });
  return { ...brew, executionStatus: "completed", recordStatus: "saved", completedAt: at, recordDetails: { bean: null, equipment, actualDoseGrams: null, actualWaterGrams: null, actualTemperatureCelsius: null, notes: null, createdAt: at, updatedAt: at } };
}
function v1Storage(brews: unknown[]) { const storage = new MemoryStorage(); storage.values.set(LOCAL_BREW_KEY, JSON.stringify({ version: 1, data: { brews } })); return storage; }

describe("parseLegacyGrindSetting", () => {
  it.each([
    ["Comandante C40", "24", { grinderId: "comandante-c40", format: "single", value: 24 }],
    ["comandante c40", "24 clicks", { grinderId: "comandante-c40", format: "single", value: 24 }],
    ["Timemore C3", "18 格", { grinderId: "timemore-c3", format: "single", value: 18 }],
    ["1Zpresso K-Ultra", "0.9.2", { grinderId: "1zpresso-k-ultra", format: "compound", parts: [0, 9, 2] }],
    ["fellow-ode-gen-2", "3.1", { grinderId: "fellow-ode-gen-2", format: "compound", parts: [3, 1] }],
    ["Eureka Mignon Specialità", "2.5", { grinderId: "eureka-mignon-specialita", format: "number", value: 2.5 }],
  ])("converts %s / %s", (grinder, setting, expected) => expect(parseLegacyGrindSetting(grinder, setting)).toEqual(expected));
  it.each([
    ["unknown grinder", "Demo Hand Grinder", "24"],
    ["prose", "1Zpresso K-Ultra", "+1.5 圈"],
    ["out of range", "Baratza Encore ESP", "41"],
    ["Ode last-step rule", "Fellow Ode Gen 2", "11.1"],
    ["wrong part count", "1Zpresso K-Ultra", "1.5"],
    ["fraction on a click grinder", "Comandante C40", "24.5"],
    ["wrong unit", "Timemore C3", "18 clicks"],
  ])("does not guess: %s", (_case, grinder, setting) => expect(parseLegacyGrindSetting(grinder, setting)).toBeUndefined());
  it("does not convert empty values", () => {
    expect(parseLegacyGrindSetting(undefined, "24")).toBeUndefined();
    expect(parseLegacyGrindSetting("Comandante C40", "")).toBeUndefined();
    expect(parseLegacyGrindSetting("  ", "  ")).toBeUndefined();
    expect(parseLegacyGrindSetting(null, null)).toBeUndefined();
  });
});

describe("Local Brew schema v1 → v2 equipment grind migration", () => {
  it("converts a safely parseable legacy pair, keeps the legacy strings and writes v2", () => {
    const storage = v1Storage([brewWith({ dripper: "V60", grinder: "Comandante C40", grinderSetting: "24" })]);
    const read = new LocalBrewRepository(storage).getById("cup");
    expect(read.ok).toBe(true);
    expect(read.value?.recordDetails?.equipment).toEqual({ dripper: "V60", grinder: "Comandante C40", grinderSetting: "24", grind: { grinderId: "comandante-c40", format: "single", value: 24 } });
    const stored = JSON.parse(storage.values.get(LOCAL_BREW_KEY)!);
    expect(stored.version).toBe(LOCAL_BREW_VERSION);
    expect(stored.data.brews[0].recordDetails.equipment.grind).toEqual({ grinderId: "comandante-c40", format: "single", value: 24 });
    const once = storage.values.get(LOCAL_BREW_KEY), writes = storage.writes;
    expect(new LocalBrewRepository(storage).getById("cup").value).toEqual(read.value);
    expect(storage.values.get(LOCAL_BREW_KEY)).toBe(once); expect(storage.writes).toBe(writes);
  });
  it("leaves a pair that cannot be converted exactly as it was", () => {
    const original = brewWith({ grinder: "Old mill", grinderSetting: "+1.5 圈" });
    const storage = v1Storage([original]);
    const read = new LocalBrewRepository(storage).getById("cup");
    expect(read.value?.recordDetails?.equipment).toEqual({ grinder: "Old mill", grinderSetting: "+1.5 圈" });
    const stored = JSON.parse(storage.values.get(LOCAL_BREW_KEY)!);
    expect(stored).toEqual({ version: LOCAL_BREW_VERSION, data: { brews: [JSON.parse(JSON.stringify(original))] } });
  });
  it("handles empty equipment, empty details and an empty store", () => {
    const noEquipment = brewWith(null, "a"), blank = { ...brewWith({ grinder: "Comandante C40" }, "b") }, noDetails = { ...brewWith(null, "c"), recordDetails: null };
    const storage = v1Storage([noEquipment, blank, noDetails]);
    const read = new LocalBrewRepository(storage).listAll();
    expect(read.ok).toBe(true);
    expect(read.value.map(brew => brew.recordDetails?.equipment ?? null)).toEqual([null, { grinder: "Comandante C40" }, null]);
    expect(JSON.parse(storage.values.get(LOCAL_BREW_KEY)!).version).toBe(LOCAL_BREW_VERSION);
    const empty = new MemoryStorage();
    expect(new LocalBrewRepository(empty).listAll()).toEqual({ ok: true, value: [] });
    expect(empty.writes).toBe(0);
  });
  it("keeps damaged entries and never converts a v2 record again", () => {
    const storage = v1Storage([brewWith({ grinder: "Comandante C40", grinderSetting: "24" }), { id: "damaged" }]);
    new LocalBrewRepository(storage).listAll();
    expect(storage.values.get(LOCAL_BREW_KEY)).toContain('"damaged"');
    const v2 = new MemoryStorage(); v2.values.set(LOCAL_BREW_KEY, JSON.stringify({ version: 2, data: { brews: [brewWith({ grinder: "Comandante C40", grinderSetting: "24" })] } }));
    expect(new LocalBrewRepository(v2).getById("cup").value?.recordDetails?.equipment?.grind).toBeUndefined();
    expect(v2.writes).toBe(0);
  });
  it("reports a failed conversion write but tolerates a failed version-only bump", () => {
    const converting = v1Storage([brewWith({ grinder: "Comandante C40", grinderSetting: "24" })]), before = converting.values.get(LOCAL_BREW_KEY);
    converting.fail = true;
    expect(new LocalBrewRepository(converting).getById("cup").ok).toBe(false);
    expect(converting.values.get(LOCAL_BREW_KEY)).toBe(before);
    const versionOnly = v1Storage([brewWith(null)]); versionOnly.fail = true;
    expect(new LocalBrewRepository(versionOnly).getById("cup").ok).toBe(true);
  });
});

describe("Recorded equipment writes", () => {
  it("stores a structured grind and drops the legacy strings it supersedes", () => {
    expect(normalizeBrewRecordDetailsInput({ equipment: { dripper: "V60", grinder: "Old mill", grinderSetting: "5", grind: { grinderId: "comandante-c40", format: "single", value: 22 } } })?.equipment)
      .toEqual({ dripper: "V60", grind: { grinderId: "comandante-c40", format: "single", value: 22 } });
  });
  it("rejects a new grind outside the current registry rules", () => {
    expect(() => normalizeBrewRecordDetailsInput({ equipment: { grind: { grinderId: "baratza-encore-esp", format: "single", value: 99 } } })).toThrow();
  });
  it("keeps legacy-only input from the current edit form and adds grind only when safe", () => {
    expect(normalizeBrewRecordDetailsInput({ equipment: { grinder: "Comandante C40", grinderSetting: "24" } })?.equipment).toEqual({ grinder: "Comandante C40", grinderSetting: "24", grind: { grinderId: "comandante-c40", format: "single", value: 24 } });
    expect(normalizeBrewRecordDetailsInput({ equipment: { grinder: "My mill", grinderSetting: "fine" } })?.equipment).toEqual({ grinder: "My mill", grinderSetting: "fine" });
    expect(normalizeBrewRecordDetailsInput({ equipment: { grind: null } })).toBeNull();
  });
  it("persists a structured grind through the Brew service", () => {
    const storage = new MemoryStorage(), repository = new LocalBrewRepository(storage);
    expect(repository.createDraft(brewWith(null)).ok).toBe(true);
    const saved = new BrewService(repository, { now: () => at }).upsertBrewRecordDetails("cup", { equipment: { grind: { grinderId: "1zpresso-k-ultra", format: "compound", parts: [1, 2, 3] } } });
    expect(saved.ok && saved.value.recordDetails?.equipment).toEqual({ grind: { grinderId: "1zpresso-k-ultra", format: "compound", parts: [1, 2, 3] } });
    expect(new LocalBrewRepository(storage).getById("cup").value?.recordDetails?.equipment?.grind).toEqual({ grinderId: "1zpresso-k-ultra", format: "compound", parts: [1, 2, 3] });
  });
  it("prefers the structured grind for display and decodes custom grinder names", () => {
    expect(recordedGrind({ grinder: "stale", grinderSetting: "1", grind: { grinderId: "comandante-c40", format: "single", value: 24 } })).toMatchObject({ grinder: "Comandante C40", setting: "24 clicks" });
    expect(recordedGrind({ grind: { grinderId: "custom:My%20mill", format: "number", value: 3 } })).toMatchObject({ grinder: "My mill", setting: "3" });
    expect(recordedGrind({ grinder: "Old mill", grinderSetting: "+1" })).toEqual({ grinder: "Old mill", setting: "+1" });
    expect(recordedGrind(null)).toEqual({});
  });
});

describe("Cloud boundary", () => {
  it("applies the same safe conversion when reading a legacy cloud row", () => {
    const row = toBrewInsert(userId, brewWith({ grinder: "Timemore C3", grinderSetting: "18" }));
    expect(fromBrewRow(row).entity.recordDetails?.equipment).toEqual({ grinder: "Timemore C3", grinderSetting: "18", grind: { grinderId: "timemore-c3", format: "single", value: 18 } });
    const untouched = brewWith({ grinder: "Old mill", grinderSetting: "5.1" });
    expect(fromBrewRow(toBrewInsert(userId, untouched)).entity).toEqual(brewPersistenceSchema.parse(untouched));
  });
  it("round-trips a structured grind losslessly", () => {
    const brew = brewPersistenceSchema.parse(brewWith({ grind: { grinderId: "custom:mine", format: "number", value: 2.5 } }));
    expect(fromBrewRow(toBrewInsert(userId, brew)).entity).toEqual(brew);
    expect(migrateLegacyEquipmentGrind(brew.recordDetails)).toBe(brew.recordDetails);
  });
});
