"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { UserExperienceLevel as ExperienceLevel, UserNeed } from "@/domain/types";
import { experienceLevelSchema, userNeedSchema } from "@/domain/schemas";
import { readSyncState, runCloudSync, SYNC_EVENT, type SyncState } from "./cloud-sync-runner";
import { useAuth } from "./auth-provider";
import { useDiscoveryPreferences } from "./discovery-preferences-provider";
import { startCopy as copy } from "./start-copy";
import "./me-v46.css";

const LEVEL_SHORT: Record<ExperienceLevel, string> = { beginner: "剛開始", developing: "會沖，還不穩", intermediate: "會調參數", advanced: "經驗多" };
const Chevron = () => <span className="cv" aria-hidden="true">›</span>;

/** 設定（原型 v46 me.js openSet）：小標分組、一列一件事。帳號狀態照實說：登入不等於同步。 */
export function MeSettings() {
  const auth = useAuth();
  const signedIn = auth.status === "authenticated";
  const [sync, setSync] = useState<SyncState | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => { const read = () => setSync(readSyncState()); const timer = setTimeout(read, 0); window.addEventListener(SYNC_EVENT, read); return () => { clearTimeout(timer); window.removeEventListener(SYNC_EVENT, read); }; }, []);
  const userId = auth.user?.id, otherOwner = !!sync && !!userId && sync.owner !== userId;
  const syncLine = otherOwner ? "這台裝置的紀錄屬於另一個帳號，不會同步。"
    : sync?.lastError ?? (sync?.lastSyncedAt ? `上次 ${new Date(sync.lastSyncedAt).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}` : "還沒同步過");
  return <main className="cm-set">
    <header className="cm-set-top"><Link className="bk" href="/me" aria-label="回到我"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.6 4.2C10.4 6.3 8.4 8.2 6.6 10c1.9 1.8 3.9 3.8 6 5.9" /></svg></Link><h1>設定</h1></header>

    <h2>帳號</h2>
    <div className="cm-set-grp">
      {auth.status === "loading" ? <p className="setrow" role="status">正在確認帳號…</p>
        : signedIn ? <>
          <div className="setrow"><span>Email</span><em>{auth.user?.email}</em></div>
          {auth.profileBootstrap === "error" && <p className="setrow is-danger">雲端資料還沒準備好，之後可以再試一次。</p>}
          {auth.profileBootstrap === "ready"
            ? <button type="button" className="setrow" disabled={busy || otherOwner} onClick={async () => { if (!userId) return; setBusy(true); await runCloudSync(userId); setBusy(false); }}><span>同步<small>登入時會在背景自動同步</small></span><em role="status">{busy ? "同步中…" : syncLine}</em></button>
            : <Link className="setrow" href="/auth?next=/me/settings"><span>填暱稱<small>完成之後才能同步</small></span><Chevron /></Link>}
          {auth.profileBootstrap === "ready" && <Link className="setrow" href="/migration"><span>把這台裝置的紀錄搬上去<small>先看一遍要搬哪些，再決定</small></span><Chevron /></Link>}
        </> : <Link className="setrow" href="/auth?next=/me/settings"><span>登入或註冊<small>換手機時，日誌和配方都還在</small></span><Chevron /></Link>}
    </div>

    <Preferences />

    <h2>其他</h2>
    <div className="cm-set-grp"><div className="setrow"><span>版本</span><em>0.1</em></div></div>

    {signedIn && <><button type="button" className="cm-set-out" onClick={() => void auth.signOut()}>登出</button><p className="cm-set-note">登出不會清掉這台裝置上的紀錄。</p></>}
  </main>;
}

/** 探索偏好：程度一列、想要的事一列一個開關；改了就存。 */
function Preferences() {
  const preferences = useDiscoveryPreferences();
  const [open, setOpen] = useState(false);
  if (!preferences.ready) return <><h2>探索</h2><div className="cm-set-grp"><p className="setrow" role="status">{copy.loading}</p></div></>;
  const { experienceLevel, selectedNeeds } = preferences.value;
  const save = (level: ExperienceLevel | null, needs: UserNeed[]) => preferences.save({ experienceLevel: level, selectedNeeds: needs });
  return <>
    <h2>探索<small>只影響配方排序</small></h2>
    <div className="cm-set-grp">
      <button type="button" className="setrow" aria-expanded={open} onClick={() => setOpen(value => !value)}><span>程度</span><em>{experienceLevel ? LEVEL_SHORT[experienceLevel] : "不設定"}</em><Chevron /></button>
      {open && <div className="cm-set-opts" role="radiogroup" aria-label="程度">
        {[null, ...experienceLevelSchema.options].map(level => <button type="button" role="radio" aria-checked={experienceLevel === level} className="setrow opt" key={level ?? "none"} onClick={() => { save(level, selectedNeeds); setOpen(false); }}>
          <span>{level ? copy[level] : copy.unset}</span>
          <svg className={`mck${experienceLevel === level ? " on" : ""}`} viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9" /></svg>
        </button>)}
      </div>}
      {userNeedSchema.options.map(need => { const on = selectedNeeds.includes(need); return <div className="setrow" key={need}>
        <span>{copy[need]}</span>
        <button type="button" className="sw" role="switch" aria-checked={on} aria-label={copy[need]} onClick={() => save(experienceLevel, on ? selectedNeeds.filter(item => item !== need) : [...selectedNeeds, need])} />
      </div>; })}
    </div>
  </>;
}
