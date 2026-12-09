"use client";

import { useEffect, useRef, useState } from "react";
import { readPrefs } from "@/repositories/local-me-extras";
import { createPortal } from "react-dom";
import { COOLED_CHANGES, cooledLine, type CooledChange, type CooledTasting } from "@/domain/cup-tasting";

const REMIND_MS = 10 * 60 * 1000;
const clock = (date: Date) => date.toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false });
const Underline = () => <svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><path d="M2 5 C 30 2, 70 8, 98 3" /></svg>;

/** 原型 end.html「十分鐘後：涼了以後」：結尾頁一行提醒、時間到從上面滑下來的通知、點了蓋上一層記涼了的味道。 */
export function CoolLater({ cooled, hot, bean, saving, onSave }: {
  cooled: CooledTasting | undefined;
  hot: string;
  bean: string | null;
  saving: boolean;
  onSave: (value: CooledTasting) => boolean;
}) {
  const [remindAt, setRemindAt] = useState<Date | null>(null);
  const [banner, setBanner] = useState(false);
  const [open, setOpen] = useState(false);
  const [reminderOn] = useState(() => readPrefs().coolReminder !== false);
  const [pick, setPick] = useState<CooledChange | null>(cooled?.change ?? null);
  const [note, setNote] = useState(cooled?.note ?? "");
  const hide = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!remindAt) return;
    const timer = setTimeout(() => {
      setBanner(true);
      if (document.hidden && "Notification" in window && Notification.permission === "granted") new Notification("CupMaster", { body: "涼了，再喝一口？跟我說說現在的味道。" });
      hide.current = setTimeout(() => setBanner(false), 7000);
    }, Math.max(0, remindAt.getTime() - Date.now()));
    return () => { clearTimeout(timer); if (hide.current) clearTimeout(hide.current); };
  }, [remindAt]);

  const remind = () => {
    setRemindAt(new Date(Date.now() + REMIND_MS));
    if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission();
  };
  const openSheet = () => { setBanner(false); setPick(cooled?.change ?? null); setNote(cooled?.note ?? ""); setOpen(true); };
  const save = () => {
    const text = note.trim();
    if (!pick && !text) { setOpen(false); return; }
    if (onSave({ ...(pick && { change: pick }), ...(text && { note: text }), at: new Date().toISOString() })) setOpen(false);
  };

  return <>
    {cooled
      ? <p className="cm-cool-n"><small>涼了以後</small>{cooledLine(cooled)}</p>
      : null}
    <p className="cm-cool-later">
      {cooled ? <>涼了以後也記下了，跟熱的時候放在同一杯。<button type="button" onClick={openSheet}>改一下</button></>
        : remindAt ? <>涼了味道會變。<button type="button" onClick={openSheet}>好，{clock(remindAt)} 提醒你</button></>
        : <>涼了味道會變。{reminderOn ? <button type="button" onClick={remind}>十分鐘後輕輕提醒我</button> : <button type="button" onClick={openSheet}>現在記下來</button>}</>}
    </p>
{remindAt && createPortal(<button type="button" className={`cm-cool-ntf${banner ? " is-on" : ""}`} onClick={openSheet} tabIndex={banner ? 0 : -1} aria-hidden={!banner}>
      <b>CupMaster　{remindAt ? clock(remindAt) : ""}</b><span>涼了，再喝一口？跟我說說現在的味道。</span>
    </button>, document.body)}
    {open && <div className="cm-cool" role="dialog" aria-modal="true" aria-labelledby="cm-cool-h">
      <div className="cm-cool-in">
        <p className="cm-cool-meta">十分鐘後　{clock(new Date())}{bean ? `　·　${bean}` : ""}</p>
        <h2 id="cm-cool-h">涼了以後呢？</h2>
        {hot && <p className="cm-cool-was">熱的時候你說：<q>{hot}</q></p>}
        <div className="cm-cool-ops" role="group" aria-label="跟熱的時候比">
          {COOLED_CHANGES.map(item => <button type="button" key={item.key} aria-pressed={pick === item.key} onClick={() => setPick(pick === item.key ? null : item.key)}>{item.label}<Underline /></button>)}
        </div>
        <label className="cm-taste-sr" htmlFor="cm-cool-note">想多寫一句</label>
        <input id="cm-cool-note" maxLength={200} value={note} onChange={event => setNote(event.target.value)} placeholder="想多寫一句也可以（不寫也沒關係）" enterKeyHint="done" />
        <button type="button" className="cm-cool-ok" onClick={save} disabled={saving}>{saving ? "記下來…" : "記下來"}</button>
        <button type="button" className="cm-cool-skip" onClick={() => setOpen(false)}>先不用</button>
      </div>
    </div>}
  </>;
}
