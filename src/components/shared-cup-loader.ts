"use client";
import { sharedCupDetailSchema, type SharedCupDetail } from "@/domain/shared-cup";
import { LocalSavedCupRepository } from "@/repositories/local-saved-cup-repository";

/** 先拿最新公開的版本；對方取消公開或連不上時，用自己收藏的那份。 */
export async function loadSharedCup(cupId: string): Promise<{ detail: SharedCupDetail; fromSaved: boolean } | null> {
  try {
    const response = await fetch(`/api/community/${encodeURIComponent(cupId)}`);
    if (response.ok) { const parsed = sharedCupDetailSchema.safeParse(await response.json()); if (parsed.success) return { detail: parsed.data, fromSaved: false }; }
  } catch { /* 改用收藏 */ }
  const saved = new LocalSavedCupRepository().get(cupId);
  return saved ? { detail: saved.detail, fromSaved: true } : null;
}
