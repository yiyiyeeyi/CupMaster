import type { Brew, SuggestedBrewPlan } from "@/domain";
import type { BeanRecord } from "@/domain/beans";
import type { PreparationSyncRecord } from "@/domain/brew-preparation";
import { userRecipeStamp, type UserRecipeSyncRecord } from "@/domain/user-recipe";
import type { RemoteResult } from "@/infrastructure/cloud/remote-repository-contracts";

/**
 * 帳號同步（Cloud 5）：手機上的紀錄仍是主體，雲端是另一份。
 * 規則：同一筆兩邊都有時，以 updatedAt 比較晚的為準；準備紀錄被任一邊刪掉就兩邊都刪。
 * 只處理日誌（brews）、下一杯（suggested plans）、豆子、存的配方。
 */
export type Versioned<T> = { entity: T; revision?: number };
export type SyncPlan<T> = { pull: T[]; push: Versioned<T>[] };

export function reconcile<T>(local: T[], remote: Versioned<T>[], key: { id(item: T): string; stamp(item: T): string; deleted?(item: T): boolean }): SyncPlan<T> {
  const mine = new Map(local.map(item => [key.id(item), item])), theirs = new Map(remote.map(item => [key.id(item.entity), item]));
  const pull: T[] = [], push: Versioned<T>[] = [];
  for (const [id, item] of mine) {
    const other = theirs.get(id);
    if (!other) { push.push({ entity: item }); continue; }
    const localGone = key.deleted?.(item) ?? false, remoteGone = key.deleted?.(other.entity) ?? false;
    if (localGone && remoteGone) continue;
    if (localGone !== remoteGone) { if (localGone) push.push({ entity: item, revision: other.revision }); else pull.push(other.entity); continue; }
    const order = key.stamp(item).localeCompare(key.stamp(other.entity));
    if (order > 0) push.push({ entity: item, revision: other.revision });
    else if (order < 0) pull.push(other.entity);
  }
  for (const [id, other] of theirs) if (!mine.has(id)) pull.push(other.entity);
  return { pull, push };
}

type Done = { ok: true } | { ok: false; message?: string };
export interface SyncLocal {
  brews(): Brew[] | null; putBrew(brew: Brew): Done;
  plans(): SuggestedBrewPlan[] | null; putPlan(plan: SuggestedBrewPlan): Done;
  beans(): BeanRecord[] | null; putBean(bean: BeanRecord): Done;
  preparations(): PreparationSyncRecord[] | null; putPreparation(record: PreparationSyncRecord): Done;
  /** 我的配方。沒給就不同步（舊的呼叫端、測試）。 */
  userRecipes?(): UserRecipeSyncRecord[] | null; putUserRecipe?(record: UserRecipeSyncRecord): Done;
}
export interface SyncRemote {
  brews(): Promise<RemoteResult<Brew[]>>; putBrew(brew: Brew): Promise<RemoteResult<unknown>>;
  plans(): Promise<RemoteResult<SuggestedBrewPlan[]>>; putPlan(plan: SuggestedBrewPlan): Promise<RemoteResult<unknown>>;
  beans(): Promise<RemoteResult<Array<{ entity: BeanRecord; revision: number }>>>; putBean(bean: BeanRecord, revision?: number): Promise<RemoteResult<unknown>>;
  preparations(): Promise<RemoteResult<Array<{ entity: PreparationSyncRecord; revision: number }>>>; userRecipes?(): Promise<RemoteResult<Array<{ entity: UserRecipeSyncRecord; revision: number }>>>; putUserRecipe?(record: UserRecipeSyncRecord, revision?: number): Promise<RemoteResult<unknown>>;
  putPreparation(record: PreparationSyncRecord, revision?: number): Promise<RemoteResult<unknown>>;
}
export type SyncReport = { ok: boolean; pulled: number; pushed: number; failed: number; at: string };

const byUpdate = { id: (item: { id: string }) => item.id, stamp: (item: { updatedAt: string }) => item.updatedAt };
const prepStamp = (record: PreparationSyncRecord) => record.deletedAt ?? record.entry?.updatedAt ?? "";

export async function syncOnce(local: SyncLocal, remote: SyncRemote, now = () => new Date().toISOString()): Promise<SyncReport> {
  let pulled = 0, pushed = 0, failed = 0, ok = true;
  const count = (done: Done | RemoteResult<unknown>) => { if (!done.ok) failed++; return done.ok; };
  async function run<T>(mine: T[] | null, theirs: RemoteResult<Versioned<T>[]>, key: Parameters<typeof reconcile<T>>[2], putLocal: (item: T) => Done, putRemote: (item: T, revision?: number) => Promise<RemoteResult<unknown>>) {
    if (mine === null || !theirs.ok) { ok = false; return; }
    const plan = reconcile(mine, theirs.value, key);
    for (const item of plan.pull) if (count(putLocal(item))) pulled++;
    for (const item of plan.push) if (count(await putRemote(item.entity, item.revision))) pushed++;
  }
  const unversioned = <T>(result: RemoteResult<T[]>): RemoteResult<Versioned<T>[]> => result.ok ? { ok: true, value: result.value.map(entity => ({ entity })) } : result;

  await run<BeanRecord>(local.beans(), await remote.beans(), byUpdate, bean => local.putBean(bean), (bean, revision) => remote.putBean(bean, revision));
  await run<PreparationSyncRecord>(local.preparations(), await remote.preparations(), { id: record => record.id, stamp: prepStamp, deleted: record => !!record.deletedAt || !record.entry }, record => local.putPreparation(record), (record, revision) => remote.putPreparation(record, revision));
  if (local.userRecipes && local.putUserRecipe && remote.userRecipes && remote.putUserRecipe) {
    const putLocal = local.putUserRecipe.bind(local), putRemote = remote.putUserRecipe.bind(remote);
    await run<UserRecipeSyncRecord>(local.userRecipes(), await remote.userRecipes(), { id: record => record.id, stamp: userRecipeStamp, deleted: record => !!record.deletedAt || !record.recipe }, record => putLocal(record), (record, revision) => putRemote(record, revision));
  }
  await run<Brew>(local.brews(), unversioned(await remote.brews()), byUpdate, brew => local.putBrew(brew), brew => remote.putBrew(brew));
  await run<SuggestedBrewPlan>(local.plans(), unversioned(await remote.plans()), byUpdate, plan => local.putPlan(plan), plan => remote.putPlan(plan));
  return { ok: ok && failed === 0, pulled, pushed, failed, at: now() };
}
