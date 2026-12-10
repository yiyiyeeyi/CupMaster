"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Recipe } from "@/domain";
import { buildUserRecipe, scalePours, userRecipeDraft, USER_RECIPE_PREFIX, type UserRecipeDraft } from "@/domain/user-recipe";
import { LocalUserRecipeRepository } from "@/repositories/local-user-recipe-repository";
import { Chip } from "../../design/base-ui/components/Chip";
import { AddChip, Step } from "./preparation-controls";
import { TopBar } from "./top-bar";
import "./quick-prepare-v17.css";
import "./prepare-v46.css";
import "./user-recipes.css";

const DRIPPERS = ["V60 02", "Kalita 155", "Origami M", "Chemex", "聰明濾杯", "Flat-bottom dripper"];
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
/** 手機鍵盤的「完成」只是收鍵盤，不要直接把配方存掉 */
const blurOnEnter = (event: React.KeyboardEvent<HTMLInputElement>) => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } };
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/**
 * 改配方、自己創配方（原型 v46 index.html .mEdit / .mNew）：
 * 跟準備頁同一個樣子，但沒有豆子、沒有「開始沖」，下面是「取消／儲存配方」。
 */
export function UserRecipeEditor({ recipeId, from }: { recipeId?: string; from?: Recipe | null }) {
  const router = useRouter();
  const [existing, setExisting] = useState<Recipe | null>(null);
  const [draft, setDraft] = useState<UserRecipeDraft | null>(null);
  const [error, setError] = useState<string | null>(null), [missing, setMissing] = useState(false), [armed, setArmed] = useState(false);
  const [customDrippers, setCustomDrippers] = useState<string[]>([]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!recipeId) { setDraft(userRecipeDraft(from)); return; }
      const found = new LocalUserRecipeRepository().get(recipeId);
      if (!found) { setMissing(true); return; }
      setExisting(found); setDraft(userRecipeDraft(found));
    }, 0);
    return () => clearTimeout(timer);
  }, [recipeId, from]);

  if (missing) return <main className="cm-prep cm-myr"><TopBar back={{ href: "/me/recipes", label: "回我的配方" }} title="我的配方" spacer={false} /><div className="cm-prep-pad"><p className="cm-prep-hint" role="status">找不到這個配方，可能已經刪掉了。</p><Link href="/me/recipes">回我的配方</Link></div></main>;
  if (!draft) return <main className="cm-prep cm-myr"><p className="cm-prep-hint" role="status">讀取中…</p></main>;

  const set = (patch: Partial<UserRecipeDraft>) => { setDraft({ ...draft, ...patch }); setError(null); };
  const water = (next: number) => set({ totalWaterGrams: next, pours: scalePours(draft.pours, next) });
  const total = draft.pours.reduce((sum, pour) => sum + pour.durationSeconds, 0);
  const drippers = [...new Set([...DRIPPERS, draft.dripper, ...customDrippers].filter(Boolean))];
  const ratio = `1:${(draft.totalWaterGrams / draft.doseGrams).toFixed(1).replace(/\.0$/, "")}`;

  function setPour(index: number, patch: { grams?: number; seconds?: number }) {
    if (!draft) return;
    const pours = draft.pours.map((pour, at) => at !== index ? pour : {
      ...pour,
      ...(patch.grams !== undefined && { targetWaterGrams: clamp(patch.grams, (draft.pours[index - 1]?.targetWaterGrams ?? 0) + 5, (draft.pours[index + 1]?.targetWaterGrams ?? 2000) - 5) }),
      ...(patch.seconds !== undefined && { durationSeconds: clamp(patch.seconds, 5, 600) }),
    });
    set({ pours });
  }
  function addPour() {
    if (!draft || draft.pours.length >= 8) return;
    const last = draft.pours[draft.pours.length - 1], before = draft.pours[draft.pours.length - 2]?.targetWaterGrams ?? 0;
    const mid = Math.round((before + last.targetWaterGrams) / 2 / 5) * 5, half = Math.max(5, Math.round(last.durationSeconds / 2 / 5) * 5);
    set({ pours: [...draft.pours.slice(0, -1), { id: crypto.randomUUID(), title: "", targetWaterGrams: mid, durationSeconds: half }, { ...last, durationSeconds: Math.max(5, last.durationSeconds - half) }] });
  }
  function removePour() {
    if (!draft || draft.pours.length <= 1) return;
    const removed = draft.pours[draft.pours.length - 2], last = draft.pours[draft.pours.length - 1];
    set({ pours: [...draft.pours.slice(0, -2), { ...last, durationSeconds: last.durationSeconds + (removed?.durationSeconds ?? 0) }] });
  }
  function save() {
    if (!draft) return;
    const built = buildUserRecipe(draft, new Date().toISOString(), `${USER_RECIPE_PREFIX}${crypto.randomUUID()}`, existing);
    if (!built.ok) { setError(built.message); return; }
    const saved = new LocalUserRecipeRepository().save(built.value);
    if (!saved.ok) { setError(saved.message); return; }
    router.push("/me/recipes");
  }
  function remove() {
    if (!existing) return;
    if (!armed) { setArmed(true); return; }
    const result = new LocalUserRecipeRepository().remove(existing.id);
    if (result.ok) router.push("/me/recipes"); else setError(result.message);
  }

  return <main className="cm-prep cm-myr">
    <TopBar back={{ href: "/me/recipes", label: "回我的配方" }} title={draft.title || (existing ? "我的配方" : "新配方")} spacer={false} />
    <form onSubmit={event => { event.preventDefault(); save(); }}>
      <div className="cm-prep-pad cm-myr-pad">
        <p className="cm-prep-kick">{existing ? "我的配方" : "新配方"}</p>
        <input className="cm-myr-name" value={draft.title} maxLength={40} placeholder="幫它取個名字" aria-label="配方名字" enterKeyHint="done" onKeyDown={blurOnEnter} onChange={event => set({ title: event.target.value })} />
        <p className="cm-prep-meta">{existing ? `配方不綁豆子，沖的時候再選 · 第 ${existing.currentVersion.version} 版` : from ? `從「${from.currentVersion.title}」改起，數字之後都能改` : "先選濾杯，數字之後都能改"}</p>

        <section className="cm-prep-grp" aria-label="濾杯">
          <div className="cm-prep-gh"><h2>濾杯</h2></div>
          <div className="cm-prep-chips">
            {drippers.map(item => <Chip key={item} className="cm-prep-chip" pressed={draft.dripper === item} onPressedChange={() => set({ dripper: item })}>{item}</Chip>)}
            <AddChip onAdd={value => { setCustomDrippers(list => [...list, value]); set({ dripper: value }); }} />
          </div>
        </section>

        <section className="cm-prep-grp" aria-label="粉水比">
          <div className="cm-prep-gh"><h2>粉水比</h2><span className="r"><em>{ratio}</em></span></div>
          <div className="cm-prep-row"><span className="lab">水</span><Step label="水" unit="g" value={draft.totalWaterGrams} onStep={d => water(clamp(draft.totalWaterGrams + d * 10, 50, 2000))} /></div>
          <div className="cm-prep-row"><span className="lab">粉</span><Step label="粉" unit="g" value={draft.doseGrams} onStep={d => set({ doseGrams: clamp(draft.doseGrams + d, 1, 100) })} /></div>
        </section>

        <section className="cm-prep-grp" aria-label="水溫">
          <div className="cm-prep-row"><h2 className="cm-prep-h">水溫</h2><Step label="水溫" unit="°C" value={draft.temperatureCelsius} onStep={d => set({ temperatureCelsius: clamp(draft.temperatureCelsius + d, 60, 100) })} /></div>
        </section>

        <section className="cm-prep-grp" aria-label="研磨">
          <div className="cm-prep-gh"><h2>研磨</h2><span className="r">寫你看得懂的就好</span></div>
          <input className="cm-myr-text" value={draft.grindDescription} maxLength={60} placeholder="例如：中細、C40 第 24 格" aria-label="研磨" enterKeyHint="done" onKeyDown={blurOnEnter} onChange={event => set({ grindDescription: event.target.value })} />
        </section>

        <section className="cm-prep-grp" aria-label="每段注水">
          <div className="cm-prep-gh"><h2>每段注水</h2><span className="r">{draft.pours.length} 段 · 共 {clock(total)}</span></div>
          <ol className="cm-myr-pours">{draft.pours.map((pour, index) => <li key={pour.id}>
            <span className="n">{index === 0 ? "悶蒸" : `第 ${index + 1} 段`}</span>
            <span className="bar" aria-hidden="true"><i style={{ transform: `scaleX(${clamp(pour.targetWaterGrams / draft.totalWaterGrams, 0, 1)})` }} /></span>
            {index === draft.pours.length - 1
              ? <span className="g">到 {draft.totalWaterGrams}<small>g</small></span>
              : <Step label={`${index === 0 ? "悶蒸" : `第 ${index + 1} 段`}倒到`} unit="g" value={pour.targetWaterGrams} onStep={d => setPour(index, { grams: pour.targetWaterGrams + d * 5 })} />}
            <Step label={`${index === 0 ? "悶蒸" : `第 ${index + 1} 段`}秒數`} unit="秒" value={pour.durationSeconds} onStep={d => setPour(index, { seconds: pour.durationSeconds + d * 5 })} />
          </li>)}</ol>
          <div className="cm-prep-padd">
            <button type="button" onClick={addPour} disabled={draft.pours.length >= 8}>＋加一段</button>
            <button type="button" onClick={removePour} disabled={draft.pours.length <= 1}>－少一段</button>
          </div>
        </section>

        <section className="cm-prep-grp" aria-label="備註">
          <div className="cm-prep-gh"><h2>備註</h2><span className="r">選填</span></div>
          <textarea className="cm-myr-text" rows={3} value={draft.note} maxLength={300} placeholder="這個配方適合什麼豆子、想喝到什麼" aria-label="備註" onChange={event => set({ note: event.target.value })} />
        </section>

        {error && <p className="cm-prep-error" role="alert">{error}</p>}
        {existing && <button type="button" className={armed ? "cm-myr-del is-armed" : "cm-myr-del"} onClick={remove}>{armed ? "再按一次就刪掉" : "刪掉這個配方"}</button>}
      </div>
      <div className="cm-prep-fade cm-myr-fade" aria-hidden="true" />
      <div className="cm-myr-acts">
        <Link href="/me/recipes" className="is-cancel">取消</Link>
        <button type="submit" className="is-save">{existing ? "儲存配方" : "建立配方"}</button>
      </div>
    </form>
  </main>;
}
