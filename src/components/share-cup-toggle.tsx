"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cloudCall } from "@/infrastructure/cloud/http-repositories";
import { useAuth } from "./auth-provider";
import { runCloudSync } from "./cloud-sync-runner";

/** 自己的這一杯要不要放到「大家在沖」。預設只有自己看得到；沒登入就先去登入。 */
export function useCupSharing(brewId: string) {
  const auth = useAuth(), router = useRouter();
  const userId = auth.status === "authenticated" && auth.profileBootstrap === "ready" ? auth.user?.id ?? null : null;
  const [shared, setShared] = useState<boolean | null>(null), [busy, setBusy] = useState(false), [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    void cloudCall(userId)<string[]>("share", "mine", []).then(result => { if (alive) setShared(result.ok ? result.value.includes(brewId) : false); });
    return () => { alive = false; };
  }, [userId, brewId]);
  async function toggle() {
    if (auth.status !== "authenticated") { router.push(`/auth?next=${encodeURIComponent(`/journal/${brewId}`)}`); return; }
    if (!userId || busy || shared === null) return;
    setBusy(true); setNote(null);
    const next = !shared;
    if (next) await runCloudSync(userId);
    const result = await cloudCall(userId)("share", next ? "publish" : "unpublish", [brewId]);
    if (result.ok) setShared(next);
    else setNote(result.code === "permission_denied" ? "先到「我」取一個暱稱，大家才知道是誰沖的。" : result.code === "not_found" ? "這杯還沒傳到雲端，等一下再試。" : "現在連不上，等一下再試。");
    setBusy(false);
  }
  return { shared: !!shared, ready: auth.status !== "authenticated" || shared !== null, busy, note, toggle };
}
