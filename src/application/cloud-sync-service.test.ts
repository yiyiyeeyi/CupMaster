import { describe, expect, it } from "vitest";
import { reconcile, syncOnce, type SyncLocal, type SyncRemote } from "./cloud-sync-service";
import type { PreparationSyncRecord } from "@/domain/brew-preparation";
import type { Brew } from "@/domain";
import type { BeanRecord } from "@/domain/beans";
import type { UserRecipeSyncRecord } from "@/domain/user-recipe";

type Item = { id: string; updatedAt: string };
const key = { id: (item: Item) => item.id, stamp: (item: Item) => item.updatedAt };
const t = (minute: number) => `2026-12-08T10:${String(minute).padStart(2, "0")}:00.000Z`;

describe("reconcile", () => {
  it("pushes local-only, pulls remote-only, and keeps the later edit", () => {
    const plan = reconcile<Item>(
      [{ id: "a", updatedAt: t(1) }, { id: "b", updatedAt: t(5) }, { id: "c", updatedAt: t(1) }, { id: "s", updatedAt: t(3) }],
      [{ entity: { id: "b", updatedAt: t(2) }, revision: 4 }, { entity: { id: "c", updatedAt: t(9) }, revision: 2 }, { entity: { id: "d", updatedAt: t(1) } }, { entity: { id: "s", updatedAt: t(3) }, revision: 1 }],
      key,
    );
    expect(plan.push).toEqual([{ entity: { id: "a", updatedAt: t(1) } }, { entity: { id: "b", updatedAt: t(5) }, revision: 4 }]);
    expect(plan.pull.map(item => item.id)).toEqual(["c", "d"]);
  });

  it("lets a deletion win on either side and leaves both-deleted alone", () => {
    const record = (id: string, deleted: boolean, minute: number): PreparationSyncRecord => deleted ? { id, entry: null, deletedAt: t(minute) } : { id, entry: { updatedAt: t(minute) } as PreparationSyncRecord["entry"], deletedAt: null };
    const prepKey = { id: (r: PreparationSyncRecord) => r.id, stamp: (r: PreparationSyncRecord) => r.deletedAt ?? r.entry?.updatedAt ?? "", deleted: (r: PreparationSyncRecord) => !!r.deletedAt };
    const plan = reconcile(
      [record("gone-here", true, 1), record("gone-there", false, 50), record("gone-both", true, 59)],
      [{ entity: record("gone-here", false, 50), revision: 3 }, { entity: record("gone-there", true, 1), revision: 2 }, { entity: record("gone-both", true, 1), revision: 5 }],
      prepKey,
    );
    expect(plan.push.map(item => [item.entity.id, item.revision])).toEqual([["gone-here", 3]]);
    expect(plan.pull.map(item => item.id)).toEqual(["gone-there"]);
  });
});

describe("syncOnce", () => {
  it("writes each side and reports failures without stopping", async () => {
    const localWrites: string[] = [], remoteWrites: string[] = [];
    const brew = (id: string, minute: number) => ({ id, updatedAt: t(minute) }) as Brew, bean = (id: string, minute: number) => ({ id, updatedAt: t(minute) }) as BeanRecord;
    const local: SyncLocal = {
      brews: () => [brew("brew-local", 1)], putBrew: b => { localWrites.push(b.id); return { ok: true }; },
      plans: () => [], putPlan: () => ({ ok: true }),
      beans: () => [bean("bean-1", 1)], putBean: b => { localWrites.push(b.id); return { ok: true }; },
      preparations: () => [], putPreparation: () => ({ ok: true }),
    };
    const remote: SyncRemote = {
      brews: async () => ({ ok: true, value: [brew("brew-remote", 2)] }), putBrew: async b => { remoteWrites.push(b.id); return { ok: false, code: "persistence_failed", message: "x" }; },
      plans: async () => ({ ok: true, value: [] }), putPlan: async () => ({ ok: true, value: null }),
      beans: async () => ({ ok: true, value: [{ entity: bean("bean-1", 7), revision: 2 }] }), putBean: async () => ({ ok: true, value: null }),
      preparations: async () => ({ ok: true, value: [] }), putPreparation: async () => ({ ok: true, value: null }),
    };
    const report = await syncOnce(local, remote, () => "now");
    expect(localWrites).toEqual(["bean-1", "brew-remote"]);
    expect(remoteWrites).toEqual(["brew-local"]);
    expect(report).toEqual({ ok: false, pulled: 2, pushed: 0, failed: 1, at: "now" });
  });

  it("syncs my recipes both ways when both sides support it", async () => {
    const rec = (id: string, minute: number): UserRecipeSyncRecord => ({ id, recipe: { id, currentVersion: { createdAt: t(minute) } } as UserRecipeSyncRecord["recipe"], deletedAt: null });
    const pulled: string[] = [], pushed: string[] = [];
    const local: SyncLocal = {
      brews: () => [], putBrew: () => ({ ok: true }), plans: () => [], putPlan: () => ({ ok: true }), beans: () => [], putBean: () => ({ ok: true }), preparations: () => [], putPreparation: () => ({ ok: true }),
      userRecipes: () => [rec("my-mine", 5), rec("my-both", 1)], putUserRecipe: record => { pulled.push(record.id); return { ok: true }; },
    };
    const remote: SyncRemote = {
      brews: async () => ({ ok: true, value: [] }), putBrew: async () => ({ ok: true, value: null }), plans: async () => ({ ok: true, value: [] }), putPlan: async () => ({ ok: true, value: null }),
      beans: async () => ({ ok: true, value: [] }), putBean: async () => ({ ok: true, value: null }), preparations: async () => ({ ok: true, value: [] }), putPreparation: async () => ({ ok: true, value: null }),
      userRecipes: async () => ({ ok: true, value: [{ entity: rec("my-both", 9), revision: 2 }, { entity: { id: "my-gone", recipe: null, deletedAt: t(3) }, revision: 1 }] }),
      putUserRecipe: async record => { pushed.push(record.id); return { ok: true, value: null }; },
    };
    const report = await syncOnce(local, remote, () => "now");
    expect(pushed).toEqual(["my-mine"]);
    expect(pulled).toEqual(["my-both", "my-gone"]);
    expect(report.ok).toBe(true);
  });
});
