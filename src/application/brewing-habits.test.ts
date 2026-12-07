import { describe, expect, it, vi } from "vitest";
import { brewingHabitsSchema, hasBrewingHabits, normalizeBrewingHabits, type BrewingHabits } from "@/domain/brewing-habits";
import { validateLocalCloudMigrationGraph } from "@/domain/cloud-migration";
import { LocalBrewingHabitsRepository, BREWING_HABITS_KEY } from "@/repositories/local-brewing-habits-repository";
import { fromBrewingHabitsRow, toBrewingHabitsRow } from "@/infrastructure/cloud/mappers/brewing-habits-mapper";
import { CloudMappingError } from "@/infrastructure/cloud/cloud-row-schemas";
import { CloudParityMigrationGateway } from "@/infrastructure/cloud/cloud-parity-migration-gateway";
import type { RemoteBrewingHabitsRepository, RemoteParityRepository } from "@/infrastructure/cloud/remote-repository-contracts";
import type { CloudMigrationGateway } from "@/infrastructure/cloud/cloud-migration-remote-gateway";
import type { LocalRepositoryBundle } from "@/infrastructure/repositories/repository-composition";
import { LocalUserProfileRepository } from "@/repositories/local-user-profile-repository";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { LocalSuggestedPlanRepository } from "@/repositories/local-suggested-plan-repository";
import { MockRecipeRepository } from "@/repositories/mock-recipe-repository";
import { LocalBeanRepository } from "@/repositories/local-bean-repository";
import { LocalBrewPreparationRepository } from "@/repositories/local-brew-preparation-repository";
import { DemoSeedService } from "@/dev/demo-seed-service";
import { MigrationRemotePreflightService } from "./migration-remote-preflight-service";
import { MigrationReviewService } from "./migration-review-service";

class MemoryStorage { values = new Map<string, string>(); getItem(key: string) { return this.values.get(key) ?? null; } setItem(key: string, value: string) { this.values.set(key, value); } }
const at = "2026-11-25T00:00:00.000Z", userId = "11111111-1111-4111-8111-111111111111";
const habits: BrewingHabits = { grinderId: "comandante-c40", grind: { grinderId: "comandante-c40", format: "single", value: 24 }, dripper: "Kalita Wave 155", brewTemperatureMode: "iced", iceGrams: 80, doseGrams: 18, updatedAt: at };

describe("Brewing habits contract", () => {
  it("accepts a full and an empty set of habits", () => {
    expect(brewingHabitsSchema.parse(habits)).toEqual(habits);
    expect(brewingHabitsSchema.parse({ updatedAt: at })).toEqual({ updatedAt: at });
    expect(hasBrewingHabits({ updatedAt: at })).toBe(false);
    expect(hasBrewingHabits(habits)).toBe(true);
  });
  it("rejects a setting for a different grinder, ice for a hot default and impossible doses", () => {
    expect(brewingHabitsSchema.safeParse({ ...habits, grinderId: "timemore-c3" }).success).toBe(false);
    expect(brewingHabitsSchema.safeParse({ ...habits, brewTemperatureMode: "hot" }).success).toBe(false);
    expect(brewingHabitsSchema.safeParse({ ...habits, doseGrams: 0 }).success).toBe(false);
    expect(brewingHabitsSchema.safeParse({ ...habits, doseGrams: 101 }).success).toBe(false);
  });
  it("keeps a stored setting readable after the grinder registry changes", () => {
    expect(brewingHabitsSchema.safeParse({ ...habits, grinderId: "custom:mine", grind: { grinderId: "custom:mine", format: "single", value: 999 } }).success).toBe(true);
  });
  it("normalizes edits: the grind implies its grinder and hot drops the ice", () => {
    expect(normalizeBrewingHabits({ grind: { grinderId: "timemore-c3", format: "single", value: 15 } }, at)).toEqual({ grinderId: "timemore-c3", grind: { grinderId: "timemore-c3", format: "single", value: 15 }, updatedAt: at });
    expect(normalizeBrewingHabits({ brewTemperatureMode: "hot", iceGrams: 50 }, at)).toEqual({ brewTemperatureMode: "hot", updatedAt: at });
  });
});

describe("LocalBrewingHabitsRepository", () => {
  it("starts empty, saves and reloads", () => {
    const storage = new MemoryStorage(), repository = new LocalBrewingHabitsRepository(storage);
    expect(repository.load()).toEqual({ ok: true, value: null });
    expect(repository.save(habits)).toEqual({ ok: true, value: habits });
    expect(new LocalBrewingHabitsRepository(storage).load()).toEqual({ ok: true, value: habits });
  });
  it("reports damaged data as unavailable and leaves it in place", () => {
    const storage = new MemoryStorage(); storage.setItem(BREWING_HABITS_KEY, "{broken");
    expect(new LocalBrewingHabitsRepository(storage).load().ok).toBe(false);
    expect(storage.getItem(BREWING_HABITS_KEY)).toBe("{broken");
  });
  it("refuses to save invalid habits", () => {
    const storage = new MemoryStorage();
    expect(new LocalBrewingHabitsRepository(storage).save({ ...habits, doseGrams: -1 }).ok).toBe(false);
    expect(storage.getItem(BREWING_HABITS_KEY)).toBeNull();
  });
});

describe("Brewing habits cloud mapper", () => {
  it("round-trips the payload with revision and owner", () => {
    const row = toBrewingHabitsRow(userId, habits, 3);
    expect(row).toMatchObject({ user_id: userId, revision: 3, deleted_at: null });
    expect(fromBrewingHabitsRow(row)).toEqual({ entity: habits, revision: 3 });
  });
  it("rejects invalid and deleted rows", () => {
    expect(() => fromBrewingHabitsRow({ ...toBrewingHabitsRow(userId, habits), payload: { doseGrams: "18" } })).toThrow(CloudMappingError);
    expect(() => fromBrewingHabitsRow({ ...toBrewingHabitsRow(userId, habits), deleted_at: at })).toThrow(/deleted/);
    expect(() => toBrewingHabitsRow("not-a-uuid", habits)).toThrow(CloudMappingError);
  });
});

function remoteHabits(initial: BrewingHabits | null) {
  let stored = initial ? { entity: initial, revision: 1 } : null;
  const repository: RemoteBrewingHabitsRepository = {
    read: vi.fn(async () => ({ ok: true as const, value: stored })),
    write: vi.fn(async (entity: BrewingHabits) => { stored = { entity, revision: (stored?.revision ?? 0) + 1 }; return { ok: true as const, value: stored }; }),
  };
  return repository;
}
const emptyParity = (): RemoteParityRepository => ({
  listBeansForMigration: vi.fn(async () => ({ ok: true as const, value: [] })), writeBean: vi.fn(),
  listPreparationsForMigration: vi.fn(async () => ({ ok: true as const, value: [] })), writePreparation: vi.fn(),
  readLibraryState: vi.fn(async () => ({ ok: true as const, value: null })),
  writeLibraryState: vi.fn(async (entity) => ({ ok: true as const, value: { entity, revision: 1 } })),
});
const library = { legacyImportReviewed: false, redirects: {}, lineage: {}, deletedIds: [] };
const unused = { getForMigration: vi.fn(), createDraft: vi.fn(), create: vi.fn(), updateIfRevision: vi.fn() };

describe("Brewing habits in the Local → Cloud migration", () => {
  it("copies local habits when the cloud has none", async () => {
    const remote = remoteHabits(null);
    const result = await new CloudParityMigrationGateway(emptyParity(), unused, unused, remote).writeGraph({ beans: [], preparations: [], brews: [], suggestedPlans: [], libraryState: library, brewingHabits: habits });
    expect(result).toEqual({ ok: true, value: null, warnings: [] });
    expect(remote.write).toHaveBeenCalledWith(habits);
  });
  it("never overwrites cloud habits and reports the difference", async () => {
    const cloud = { ...habits, doseGrams: 15 }, remote = remoteHabits(cloud);
    const result = await new CloudParityMigrationGateway(emptyParity(), unused, unused, remote).writeGraph({ beans: [], preparations: [], brews: [], suggestedPlans: [], libraryState: library, brewingHabits: habits });
    expect(result).toEqual({ ok: true, value: null, warnings: ["brewing_habits_conflict:kept_cloud"] });
    expect(remote.write).not.toHaveBeenCalled();
    expect(await new CloudParityMigrationGateway(emptyParity(), unused, unused, remoteHabits(habits)).writeGraph({ beans: [], preparations: [], brews: [], suggestedPlans: [], libraryState: library, brewingHabits: habits })).toEqual({ ok: true, value: null, warnings: [] });
  });
  it("skips habits when there are none and fails safely without a repository", async () => {
    const remote = remoteHabits(null);
    await new CloudParityMigrationGateway(emptyParity(), unused, unused, remote).writeGraph({ beans: [], preparations: [], brews: [], suggestedPlans: [], libraryState: library, brewingHabits: null });
    expect(remote.read).not.toHaveBeenCalled();
    expect(await new CloudParityMigrationGateway(emptyParity(), unused, unused).writeGraph({ beans: [], preparations: [], brews: [], suggestedPlans: [], libraryState: library, brewingHabits: habits })).toMatchObject({ ok: false, code: "invalid_data" });
  });
  it("blocks the graph when local habits cannot be read or are invalid", () => {
    expect(validateLocalCloudMigrationGraph({ profile: null, brews: [], suggestedPlans: [], brewingHabitsUnavailable: true }).errors.map(error => error.code)).toEqual(["unsupported_local_brewing_habits"]);
    expect(validateLocalCloudMigrationGraph({ profile: null, brews: [], suggestedPlans: [], brewingHabits: { doseGrams: -1 } }).valid).toBe(false);
    expect(validateLocalCloudMigrationGraph({ profile: null, brews: [], suggestedPlans: [], brewingHabits: habits }).valid).toBe(true);
    expect(validateLocalCloudMigrationGraph({ profile: null, brews: [], suggestedPlans: [], brewingHabits: null }).valid).toBe(true);
  });
});

function localBundle(storage = new MemoryStorage()): LocalRepositoryBundle {
  return { beanRepository: new LocalBeanRepository(storage), preparationRepository: new LocalBrewPreparationRepository(storage), brewingHabitsRepository: new LocalBrewingHabitsRepository(storage), userProfileRepository: new LocalUserProfileRepository(storage), brewRepository: new LocalBrewRepository(storage), suggestedPlanRepository: new LocalSuggestedPlanRepository(storage), recipeRepository: new MockRecipeRepository() };
}
function preflightGateway(habitsRepository?: RemoteBrewingHabitsRepository): CloudMigrationGateway {
  return { parityRepository: emptyParity(), ...(habitsRepository && { brewingHabitsRepository: habitsRepository }), readProfile: vi.fn(async () => ({ ok: true as const, value: { state: "missing" as const } })), createProfile: vi.fn(), updateProfile: vi.fn(), readBrew: vi.fn(async () => ({ ok: true as const, value: { state: "missing" as const } })), createBrew: vi.fn(), patchBrew: vi.fn(), readPlan: vi.fn(async () => ({ ok: true as const, value: { state: "missing" as const } })), createPlan: vi.fn(), patchPlan: vi.fn(), listBrews: vi.fn(), listPlans: vi.fn() };
}
function seeded(withHabits: BrewingHabits | "broken" | null) {
  const storage = new MemoryStorage(), local = localBundle(storage);
  new DemoSeedService(local.userProfileRepository, local.brewRepository, local.suggestedPlanRepository, "test").seed("migration_smoke", { overwriteProfile: true });
  if (withHabits === "broken") storage.setItem(BREWING_HABITS_KEY, "broken"); else if (withHabits) local.brewingHabitsRepository?.save(withHabits);
  return local;
}

describe("Migration preflight and review with brewing habits", () => {
  it.each([
    ["absent", null, null],
    ["missing", habits, null],
    ["matching", habits, habits],
    ["conflict", habits, { ...habits, dripper: "V60" }],
  ] as const)("reports %s without blocking the migration", async (state, local, cloud) => {
    const result = await new MigrationRemotePreflightService(seeded(local), preflightGateway(remoteHabits(cloud))).collect();
    expect(result).toMatchObject({ ok: true, value: { brewingHabits: state, canStart: true } });
  });
  it("reports unavailable when the cloud habits repository is missing", async () => {
    expect(await new MigrationRemotePreflightService(seeded(habits), preflightGateway()).collect()).toMatchObject({ ok: true, value: { brewingHabits: "unavailable", canStart: true } });
  });
  it("stops before remote access when local habits are damaged", async () => {
    const gateway = preflightGateway(remoteHabits(null));
    expect(await new MigrationRemotePreflightService(seeded("broken"), gateway).collect()).toMatchObject({ ok: false, code: "local_data_invalid" });
    expect(gateway.readProfile).not.toHaveBeenCalled();
  });
  it("includes habits in the reviewed graph and warns when they cannot be read", async () => {
    expect((await new MigrationReviewService(seeded(habits)).collectSummary()).graph.brewingHabits).toEqual(habits);
    const review = await new MigrationReviewService(seeded("broken")).review();
    expect(review.validation.valid).toBe(false);
    expect(review.warnings.map(warning => warning.code)).toContain("brewing_habits_unavailable");
  });
});
