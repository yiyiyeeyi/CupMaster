import { describe, expect, it } from "vitest";
import { buildUserRecipe, userRecipeDraft } from "@/domain/user-recipe";
import { LocalUserRecipeRepository } from "./local-user-recipe-repository";

function memory() { const map = new Map<string, string>(); return { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => { map.set(key, value); } }; }
function recipe(id: string, title: string) { const built = buildUserRecipe({ ...userRecipeDraft(), title }, "2026-12-09T12:00:00.000Z", id); if (!built.ok) throw Error(built.message); return built.value; }

describe("LocalUserRecipeRepository", () => {
  it("saves, lists newest first, replaces by id and removes", () => {
    const repo = new LocalUserRecipeRepository(memory());
    repo.save(recipe("my-a", "A")); repo.save(recipe("my-b", "B")); repo.save(recipe("my-a", "A2"));
    const list = repo.list();
    expect(list.ok && list.value.map(item => item.currentVersion.title)).toEqual(["A2", "B"]);
    repo.remove("my-b");
    expect(repo.get("my-b")).toBeNull();
    expect(repo.get("my-a")?.currentVersion.title).toBe("A2");
  });

  it("keeps a tombstone when deleting so other phones delete it too", () => {
    const repo = new LocalUserRecipeRepository(memory(), () => "2026-12-09T13:00:00.000Z");
    repo.save(recipe("my-a", "A")); repo.save(recipe("my-b", "B")); repo.remove("my-a");
    expect(repo.syncRecords()?.map(record => [record.id, !!record.recipe, record.deletedAt])).toEqual([["my-b", true, null], ["my-a", false, "2026-12-09T13:00:00.000Z"]]);
    repo.save(recipe("my-a", "A again"));
    expect(repo.syncRecords()?.filter(record => record.deletedAt)).toEqual([]);
  });

  it("puts synced recipes and tombstones from the account", () => {
    const repo = new LocalUserRecipeRepository(memory());
    repo.save(recipe("my-a", "A"));
    expect(repo.putSynced({ id: "my-b", recipe: recipe("my-b", "B"), deletedAt: null }).ok).toBe(true);
    expect(repo.get("my-b")?.currentVersion.title).toBe("B");
    expect(repo.putSynced({ id: "my-a", recipe: null, deletedAt: "2026-12-09T14:00:00.000Z" }).ok).toBe(true);
    expect(repo.get("my-a")).toBeNull();
    expect(repo.syncRecords()?.find(record => record.id === "my-a")?.deletedAt).toBe("2026-12-09T14:00:00.000Z");
  });

  it("reads recipes saved before tombstones existed", () => {
    const port = memory(); const old = recipe("my-old", "Old");
    port.setItem("cupmaster:user-recipes", JSON.stringify({ version: 1, recipes: [old] }));
    expect(new LocalUserRecipeRepository(port).get("my-old")?.currentVersion.title).toBe("Old");
  });

  it("reports unreadable storage instead of throwing", () => {
    const port = memory(); port.setItem("cupmaster:user-recipes", "{broken");
    expect(new LocalUserRecipeRepository(port).list().ok).toBe(false);
  });
});
