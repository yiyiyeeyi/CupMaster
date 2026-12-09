"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { UserExperienceLevel as ExperienceLevel, UserNeed } from "@/domain/types";
import { experienceLevelSchema, userNeedSchema } from "@/domain/schemas";
import { readSyncState, runCloudSync, SYNC_EVENT, type SyncState } from "./cloud-sync-runner";
import { useAuth } from "./auth-provider";
import { useDiscoveryPreferences } from "./discovery-preferences-provider";
import { startCopy as copy } from "./start-copy";
import { changePassword, deleteAccount, hasPassword } from "@/auth/account-actions";
import { applyTheme, readPrefs, savePrefs, type MePrefs } from "@/repositories/local-me-extras";
import "./me-v46.css";

const LEVEL_SHORT: Record<ExperienceLevel, string> = { beginner: "剛開始", developing: "會沖，還不穩", intermediate: "會調參數", advanced: "經驗多" };
const Chevron = () => <span className="cv" aria-hidden="true">›</span>;

/** 設定（原型 v46 me.js openSet）：小標分組、一列一件事。帳號狀態照實說：登入不等於同步。 */
export function MeSettings() {
  const auth = useAuth();
  const signedIn = auth.status === "authenticated";
  const [sync, setSync] = useState<SyncState | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => { const read = () => setSync(readSyncState()); const timer = setTimeout(read, 0); window.addEventListener(SYNC_EVENT, read); return () => { clearTimeout(timer); window.removeEventListener(SYNC_EVENT, read); }; }, []);
  const [withPassword, setWithPassword] = useState<boolean | null>(null), [sub, setSub] = useState<"password" | "delete" | null>(null), [armed, setArmed] = useState(false), [done, setDone] = useState<string | null>(null);
  useEffect(() => { if (!signedIn) return; let alive = true; void hasPassword().then(value => { if (alive) setWithPassword(value); }); return () => { alive = false; }; }, [signedIn]);
  useEffect(() => { if (!armed) return; const timer = setTimeout(() => setArmed(false), 4000); return () => clearTimeout(timer); }, [armed]);
  async function removeAccount(password?: string) {
    const result = await deleteAccount(password);
    if (!result.ok) return result.message;
    auth.continueLocally(); setSub(null); setDone("帳號已刪除。這支手機上的紀錄還在。");
    return null;
  }
  async function armOrDelete() {
    if (!armed) { setArmed(true); return; }
    setArmed(false);
    if (withPassword) { setSub("delete"); return; }
    const message = await removeAccount(); if (message) setDone(message);
  }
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
          {withPassword === true && <button type="button" className="setrow" onClick={() => setSub("password")}><span>密碼</span><em>修改</em><Chevron /></button>}
          {withPassword === false && <div className="setrow"><span>Google</span><em>已連結</em></div>}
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

    {done && <p className="cm-set-note" role="status">{done}</p>}
    {signedIn && <><button type="button" className="cm-set-out" onClick={() => void auth.signOut()}>登出</button><p className="cm-set-note">登出不會清掉這台裝置上的紀錄。</p>
      <button type="button" className={`cm-set-del${armed ? " is-armed" : ""}`} onClick={() => void armOrDelete()}>{armed ? "再按一次就刪除，無法復原" : "刪除帳號"}</button></>}
    {sub === "password" && <PasswordPage onClose={() => setSub(null)} onDone={() => { setSub(null); setDone("密碼改好了。其他裝置要重新登入。"); }} />}
    {sub === "delete" && <DeletePage onClose={() => setSub(null)} onDelete={removeAccount} />}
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

/** 沖煮和通知的小開關；只存在這台裝置，沒設過就是開。 */
function Notifications() {
  const [prefs, setPrefs] = useState<MePrefs>({});
  useEffect(() => { const timer = setTimeout(() => setPrefs(readPrefs()), 0); return () => clearTimeout(timer); }, []);
  const toggle = (key: keyof MePrefs) => { const next = { ...prefs, [key]: prefs[key] === false }; if (savePrefs(next)) setPrefs(next); };
  const row = (key: keyof MePrefs, label: string, hint?: string) => <div className="setrow" key={key}>
    <span>{label}{hint && <small>{hint}</small>}</span>
    <button type="button" className="sw" role="switch" aria-checked={prefs[key] !== false} aria-label={label} onClick={() => toggle(key)} />
  </div>;
  const [picking, setPicking] = useState<"theme" | "lang" | "unit" | null>(null);
  const THEMES = [["light", "白底"], ["dark", "深色"], ["system", "跟著手機"]] as const;
  const theme = prefs.theme ?? "light";
  return <>
    <h2>偏好</h2>
    <div className="cm-set-grp">
      <button type="button" className="setrow" onClick={() => setPicking("lang")}><span>語言</span><em>繁體中文</em><Chevron /></button>
      <button type="button" className="setrow" onClick={() => setPicking("unit")}><span>單位</span><em>公克 · °C</em><Chevron /></button>
      <button type="button" className="setrow" onClick={() => setPicking("theme")}><span>外觀</span><em>{THEMES.find(([key]) => key === theme)?.[1]}</em><Chevron /></button>
    </div>
    {picking === "theme" && <PickPage title="外觀" options={THEMES.map(([key, label]) => ({ key, label, on: theme === key, pick: () => { const next = { ...prefs, theme: key }; if (savePrefs(next)) { setPrefs(next); applyTheme(key); } } }))} onClose={() => setPicking(null)} />}
    {/* 原型 v46 me.js 有四種語言、兩種單位，但原型本身也只有繁體中文和公克。先誠實列出現在有的，不放點了沒用的選項。 */}
    {picking === "lang" && <PickPage title="語言" note="現在只有繁體中文。简体中文、English、日本語之後會加。" options={[{ key: "zh-TW", label: "繁體中文", on: true, pick: () => undefined }]} onClose={() => setPicking(null)} />}
    {picking === "unit" && <PickPage title="單位" note="豆子和水用公克、水溫用 °C。盎司和 °F 之後會加。" options={[{ key: "metric", label: "公克 · °C", on: true, pick: () => undefined }]} onClose={() => setPicking(null)} />}
    <h2>沖煮</h2>
    <div className="cm-set-grp">{row("camera", "沖的時候開鏡頭", "關掉就只看步驟和計時，沖的時候還是可以打開")}{row("voice", "聲音", "用講的提醒你注到幾克、等幾秒")}</div>
    <h2>通知</h2>
    <div className="cm-set-grp">{row("coolReminder", "喝完十分鐘提醒", "記下涼了以後的味道")}</div>
  </>;
}

/** 推進來的一頁（原型 me.js page）：從右邊進來，左上角或 Esc 退回去。 */
function SubPage({ title, leaving, onLeave, onClose, children }: { title: string; leaving: boolean; onLeave(): void; onClose(): void; children: React.ReactNode }) {
  useEffect(() => { const key = (event: KeyboardEvent) => { if (event.key === "Escape") onLeave(); }; window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key); }, [onLeave]);
  return <div className={`cm-set-pg${leaving ? " is-out" : ""}`} role="dialog" aria-modal="true" aria-label={title} onAnimationEnd={event => { if (leaving && event.target === event.currentTarget) onClose(); }}>
    <header className="cm-set-top"><button type="button" className="bk" aria-label="回去" onClick={onLeave}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.6 4.2C10.4 6.3 8.4 8.2 6.6 10c1.9 1.8 3.9 3.8 6 5.9" /></svg></button><h1>{title}</h1></header>
    {children}
  </div>;
}

/** 一個選項一頁（原型 me.js pick）：點了打勾、自己退回去。 */
function PickPage({ title, options, note, onClose }: { title: string; options: { key: string; label: string; on: boolean; pick(): void }[]; note?: string; onClose(): void }) {
  const [leaving, setLeaving] = useState(false), [chosen, setChosen] = useState<string | null>(null);
  return <SubPage title={title} leaving={leaving} onLeave={() => setLeaving(true)} onClose={onClose}>
    <div className="cm-set-grp" role="radiogroup" aria-label={title}>{options.map(option => { const on = chosen ? chosen === option.key : option.on;
      return <button type="button" role="radio" aria-checked={on} className="setrow opt" key={option.key} onClick={() => { setChosen(option.key); option.pick(); window.setTimeout(() => setLeaving(true), 260); }}>
        <span>{option.label}</span><svg className={`mck${on ? " on" : ""}`} viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9" /></svg></button>; })}</div>
    {note && <p className="cm-set-note">{note}</p>}
  </SubPage>;
}

/** 修改密碼：現在的、新的；改好了其他裝置登出。 */
function PasswordPage({ onClose, onDone }: { onClose(): void; onDone(): void }) {
  const [leaving, setLeaving] = useState(false), [current, setCurrent] = useState(""), [next, setNext] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!current) { setError("先輸入現在的密碼"); return; }
    setBusy(true); const result = await changePassword(current, next); setBusy(false);
    if (!result.ok) { setError(result.message); return; }
    onDone();
  }
  return <SubPage title="修改密碼" leaving={leaving} onLeave={() => setLeaving(true)} onClose={onClose}>
    <form className="cm-set-form" onSubmit={submit}>
      <label><span className="cm-sr">現在的密碼</span><input type="password" autoComplete="current-password" placeholder="現在的密碼" value={current} onChange={event => setCurrent(event.target.value)} autoFocus /></label>
      <label><span className="cm-sr">新密碼</span><input type="password" autoComplete="new-password" placeholder="新密碼，至少 8 個字" minLength={8} value={next} onChange={event => setNext(event.target.value)} /></label>
      <p className="cm-set-err" role="alert">{error}</p>
      <button type="submit" className="cm-set-act" disabled={busy}>{busy ? "儲存中…" : "儲存"}</button>
    </form>
  </SubPage>;
}

/** 刪除帳號：用 Email 的帳號再輸入一次密碼才刪。 */
function DeletePage({ onClose, onDelete }: { onClose(): void; onDelete(password: string): Promise<string | null> }) {
  const [leaving, setLeaving] = useState(false), [password, setPassword] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); if (!password) { setError("輸入密碼才能刪除"); return; }
    setBusy(true); const message = await onDelete(password); setBusy(false); if (message) setError(message);
  }
  return <SubPage title="刪除帳號" leaving={leaving} onLeave={() => setLeaving(true)} onClose={onClose}>
    <p className="cm-set-lede">帳號和雲端上的日誌、配方、豆櫃會一起刪掉，不能復原。這支手機上的紀錄不會動。</p>
    <form className="cm-set-form" onSubmit={submit}>
      <label><span className="cm-sr">密碼</span><input type="password" autoComplete="current-password" placeholder="輸入密碼確認" value={password} onChange={event => setPassword(event.target.value)} autoFocus /></label>
      <p className="cm-set-err" role="alert">{error}</p>
      <button type="submit" className="cm-set-act is-danger" disabled={busy}>{busy ? "刪除中…" : "刪除帳號"}</button>
    </form>
  </SubPage>;
}
