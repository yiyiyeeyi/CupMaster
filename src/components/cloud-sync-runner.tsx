"use client";
import { LocalUserRecipeRepository } from "@/repositories/local-user-recipe-repository";
import type { UserRecipeSyncRecord } from "@/domain/user-recipe";
import { cloudCall } from "@/infrastructure/cloud/http-repositories";
import { useEffect } from "react";
import { syncOnce, type SyncLocal, type SyncRemote, type SyncReport } from "@/application/cloud-sync-service";
import { createAuthenticatedRemoteRepositoryBundle } from "@/infrastructure/repositories/repository-composition";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { LocalSuggestedPlanRepository } from "@/repositories/local-suggested-plan-repository";
import { LocalBeanRepository } from "@/repositories/local-bean-repository";
import { LocalBrewPreparationRepository } from "@/repositories/local-brew-preparation-repository";
import { useAuth } from "./auth-provider";

export const SYNC_STATE_KEY = "cupmaster:cloud-sync";
export type SyncState = { owner: string; lastSyncedAt: string | null; lastError: string | null; blocked?: boolean };
export const SYNC_EVENT = "cupmaster:synced";

export function readSyncState(): SyncState | null {
  try { const raw = window.localStorage.getItem(SYNC_STATE_KEY); return raw ? JSON.parse(raw) as SyncState : null; } catch { return null; }
}
function writeSyncState(state: SyncState) { try { window.localStorage.setItem(SYNC_STATE_KEY, JSON.stringify(state)); window.dispatchEvent(new Event(SYNC_EVENT)); } catch { /* 同步狀態寫不進去不影響紀錄本身 */ } }

function localPorts(): SyncLocal {
  const brews = new LocalBrewRepository(), plans = new LocalSuggestedPlanRepository(), beans = new LocalBeanRepository(), preps = new LocalBrewPreparationRepository(), recipes = new LocalUserRecipeRepository();
  return {
    brews: () => { const read = brews.listAll(); return read.ok ? read.value : null; },
    putBrew: brew => brews.getById(brew.id).value ? brews.updateDraft(brew) : brews.createDraft(brew),
    plans: () => { const read = plans.list(); return read.ok ? read.value : null; },
    putPlan: plan => plans.getById(plan.id).value ? plans.update(plan) : plans.create(plan),
    beans: () => { const read = beans.read(); return read.ok ? read.value.beans : null; },
    putBean: bean => beans.putSynced(bean),
    preparations: () => { const read = preps.read(); if (!read.ok) return null; const at = new Date().toISOString(); return [...read.value.entries.map(entry => ({ id: entry.id, entry, deletedAt: null })), ...read.value.deletedIds.map(id => ({ id, entry: null, deletedAt: at }))]; },
    putPreparation: record => preps.putSynced(record),
    userRecipes: () => recipes.syncRecords(),
    putUserRecipe: record => recipes.putSynced(record),
  };
}

let running: Promise<SyncReport | null> | null = null;
/** 跑一次同步。另一個帳號曾在這台裝置同步過時不動作，避免把別人的紀錄傳進你的帳號。 */
export function runCloudSync(userId: string): Promise<SyncReport | null> {
  if (running) return running;
  running = (async () => {
    const state = readSyncState();
    if (state && state.owner !== userId) { writeSyncState({ ...state, blocked: true }); return null; }
    const bundle = await createAuthenticatedRemoteRepositoryBundle();
    if (!bundle.ok || bundle.authenticatedUserId !== userId || !bundle.value.parityRepository) return null;
    const { brewRepository, suggestedPlanRepository, parityRepository } = bundle.value;
    const remote: SyncRemote = {
      brews: () => brewRepository.listAll(), putBrew: brew => brewRepository.upsertMany([brew], ""),
      plans: () => suggestedPlanRepository.list(), putPlan: plan => suggestedPlanRepository.upsertMany([plan], ""),
      beans: () => parityRepository.listBeansForMigration(), putBean: (bean, revision) => parityRepository.writeBean(bean, revision),
      preparations: () => parityRepository.listPreparationsForMigration(), putPreparation: (record, revision) => parityRepository.writePreparation(record, revision),
      userRecipes: () => cloudCall(userId)<Array<{ entity: UserRecipeSyncRecord; revision: number }>>("user-recipe", "list", []),
      putUserRecipe: (record, revision) => cloudCall(userId)("user-recipe", "write", [record, revision]),
    };
    const report = await syncOnce(localPorts(), remote);
    writeSyncState({ owner: userId, lastSyncedAt: report.ok ? report.at : state?.lastSyncedAt ?? null, lastError: report.ok ? null : `有 ${report.failed} 筆沒傳成功，下次會再試。` });
    return report;
  })().catch(() => null).finally(() => { running = null; });
  return running;
}

/** 登入後在背景同步：打開時、回到 App 時、離開 App 時，以及每分鐘一次。 */
export function CloudSyncRunner() {
  const auth = useAuth();
  const userId = auth.status === "authenticated" && auth.profileBootstrap === "ready" ? auth.user?.id ?? null : null;
  useEffect(() => {
    if (!userId) return;
    const go = () => { void runCloudSync(userId); };
    go();
    const timer = setInterval(() => { if (document.visibilityState === "visible") go(); }, 60_000);
    document.addEventListener("visibilitychange", go);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", go); };
  }, [userId]);
  return null;
}
