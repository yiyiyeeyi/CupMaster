"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { cloudCall } from "@/infrastructure/cloud/http-repositories";
import { useAuth } from "./auth-provider";
import { runCloudSync } from "./cloud-sync-runner";

/** 單杯頁：把自己存的這一杯設成公開，出現在探索頁的「大家在沖」。預設不公開，隨時可以關。 */
export function ShareCupToggle({ brewId }: { brewId: string }) {
  const auth = useAuth();
  const userId = auth.status === "authenticated" && auth.profileBootstrap === "ready" ? auth.user?.id ?? null : null;
  const [shared, setShared] = useState<boolean | null>(null), [busy, setBusy] = useState(false), [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    void cloudCall(userId)<string[]>("share", "mine", []).then(result => { if (alive) setShared(result.ok ? result.value.includes(brewId) : false); });
    return () => { alive = false; };
  }, [userId, brewId]);

  if (auth.status !== "authenticated") return <div className="cm-cup-share"><div><b>公開這杯</b><small>登入後可以把這杯分享到「大家在沖」。</small></div><Link href="/auth">登入</Link></div>;

  async function toggle() {
    if (!userId || busy || shared === null) return;
    setBusy(true); setNote(null);
    const next = !shared;
    if (next) await runCloudSync(userId);
    const result = await cloudCall(userId)("share", next ? "publish" : "unpublish", [brewId]);
    if (result.ok) setShared(next);
    else setNote(result.code === "permission_denied" ? "先到「我」取一個暱稱，大家才知道是誰沖的。" : result.code === "not_found" ? "這杯還沒傳到雲端，等一下再試。" : "現在連不上，等一下再試。");
    setBusy(false);
  }

  return <div className="cm-cup-share">
    <div><b>公開這杯</b><small>{shared ? "大家在「探索」看得到這杯的豆子、配方和你說的話。" : "只有你看得到。打開後，大家會看到豆子、配方和你說的話，不會看到你的 email。"}</small>{note && <small className="cm-cup-share-note" role="status">{note}</small>}</div>
    <button type="button" role="switch" aria-checked={!!shared} aria-label="公開這杯" disabled={busy || shared === null} onClick={() => void toggle()}><i /></button>
  </div>;
}
