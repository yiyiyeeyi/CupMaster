"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { UserExperienceLevel as ExperienceLevel, UserNeed } from "@/domain/types";
import { experienceLevelSchema, userNeedSchema } from "@/domain/schemas";
import { readSyncState, runCloudSync, SYNC_EVENT, type SyncState } from "./cloud-sync-runner";
import { useAuth } from "./auth-provider";
import { useDiscoveryPreferences } from "./discovery-preferences-provider";
import { startCopy as copy } from "./start-copy";
import { readPrefs, savePrefs, type MePrefs } from "@/repositories/local-me-extras";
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
        </> : <Link className="setrow" href="/auth?next=/me/settings"><span>登入或註冊<small>換手機時，日誌和配方都還在</small></span><Chevron /></Link>}
    </div>

    <Preferences />
    <Notifications />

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
      {open && <PickPage title="程度" options={[null, ...experienceLevelSchema.options].map(level => ({ key: level ?? "none", label: level ? copy[level] : copy.unset, on: experienceLevel === level, pick: () => save(level, selectedNeeds) }))} onClose={() => setOpen(false)} />}
      {userNeedSchema.options.map(need => { const on = selectedNeeds.includes(need); return <div className="setrow" key={need}>
        <span>{copy[need]}</span>
        <button type="button" className="sw" role="switch" aria-checked={on} aria-label={copy[need]} onClick={() => save(experienceLevel, on ? selectedNeeds.filter(item => item !== need) : [...selectedNeeds, need])} />
      </div>; })}
    </div>
  </>;
}

/** 喝完以後的提醒；只存在這台裝置。 */
function Notifications() {
  const [prefs, setPrefs] = useState<MePrefs>({});
  useEffect(() => { const timer = setTimeout(() => setPrefs(readPrefs()), 0); return () => clearTimeout(timer); }, []);
  const coolOn = prefs.coolReminder !== false;
  return <>
    <h2>通知</h2>
    <div className="cm-set-grp"><div className="setrow">
      <span>喝完十分鐘提醒<small>記下涼了以後的味道</small></span>
      <button type="button" className="sw" role="switch" aria-checked={coolOn} aria-label="喝完十分鐘提醒" onClick={() => { const next = { ...prefs, coolReminder: !coolOn }; if (savePrefs(next)) setPrefs(next); }} />
    </div></div>
  </>;
}

/** 一個選項一頁（原型 me.js pick）：從右邊推進來，點了打勾、自己退回去。 */
function PickPage({ title, options, onClose }: { title: string; options: { key: string; label: string; on: boolean; pick(): void }[]; onClose(): void }) {
  const [leaving, setLeaving] = useState(false), [chosen, setChosen] = useState<string | null>(null);
  useEffect(() => { const key = (event: KeyboardEvent) => { if (event.key === "Escape") setLeaving(true); }; window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key); }, []);
  return <div className={`cm-set-pg${leaving ? " is-out" : ""}`} role="dialog" aria-modal="true" aria-label={title} onAnimationEnd={event => { if (leaving && event.target === event.currentTarget) onClose(); }}>
    <header className="cm-set-top"><button type="button" className="bk" aria-label="回去" onClick={() => setLeaving(true)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.6 4.2C10.4 6.3 8.4 8.2 6.6 10c1.9 1.8 3.9 3.8 6 5.9" /></svg></button><h1>{title}</h1></header>
    <div className="cm-set-grp" role="radiogroup" aria-label={title}>{options.map(option => { const on = chosen ? chosen === option.key : option.on;
      return <button type="button" role="radio" aria-checked={on} className="setrow opt" key={option.key} onClick={() => { setChosen(option.key); option.pick(); window.setTimeout(() => setLeaving(true), 260); }}>
        <span>{option.label}</span><svg className={`mck${on ? " on" : ""}`} viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9" /></svg></button>; })}</div>
  </div>;
}
