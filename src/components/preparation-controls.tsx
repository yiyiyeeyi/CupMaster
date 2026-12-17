"use client";
/* 準備頁（原型 v46）：封面、豆子、沖法／濾杯、這杯想要、粉水比、水溫、研磨、更多設定。 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { BeanPicker } from "./bean-picker";
import { selectPreparationBean } from "@/application/bean-service";
import type { BrewRecipeSnapshot, Recipe } from "@/domain";
import type { PreparationSeed } from "@/application/quick-preparation";
import { synchronizePreparation } from "@/domain/brew-preparation";
import { changePrepareAmount, isRatioChanged, restorePrepareAmounts } from "@/domain/prepare-amounts";
import { applyPrepareAmounts } from "@/domain/prepare-amount-application";
import { addPour, poursMatch, removePour, restorePours } from "@/domain/prepare-pours";
import { pourMethodSchema } from "@/domain/schemas";
import { formatGrindSetting, grinders, grinderDefinition, switchGrinderSetting, type GrindSetting } from "@/domain/grinders";
import { roastAgeDays } from "@/domain/beans";
import { BREW_GOAL_CHIPS, BREW_GOAL_MAX, composeBrewGoal, parseBrewGoal, toggleBrewGoalChip } from "@/domain/brew-goal";
import { BeanBag } from "./bean-bag";
import type { BeanStarter } from "@/domain/bean-starter";
import type { BeanRecord } from "@/domain/beans";
import { WebDictationAdapter } from "@/infrastructure/voice";
import { GrinderSettingPicker } from "./grinder-setting-picker";
import { GrindRulerDial } from "./grind-ruler-dial";
import { RatioCup } from "./ratio-cup";
import { brewSheetCopy } from "./brew-sheet-copy";
import { prepareCopy as copy } from "./prepare-copy";
import { PreparePicker } from "./prepare-picker";
import { RecipeChoiceList } from "./recipe-choice-list";
import { Chip } from "../../design/base-ui/components/Chip";
import "./quick-prepare-v17.css";
import "./prepare-v46.css";

const unique = (values: string[]) => [...new Set(values.filter(Boolean))].map(value => ({ value, label: value }));
const noop = () => {};
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const ratioText = (dose: number, water: number) => `1:${Number((water / dose).toFixed(1))}`;
const PRESET_ACCESSORIES = ["Lilydrip", "濾杯蓋"];
/** 原型 v46 native.js MORE_D：抽屜裡「發現更多濾杯」。 */
const MORE_DRIPPERS = [{ name: "Hario Switch", note: "可切換浸泡" }, { name: "April Brewer", note: "平底 · 兩孔" }, { name: "Orea V4", note: "平底 · 快流速" }, { name: "Kono 名門", note: "錐形 · 慢流速" }, { name: "Melitta", note: "梯形 · 單孔" }];
const PRESET_PAPERS = ["V60 原廠漂白", "Cafec Abaca", "Sibarist Fast", "Kalita 波浪", "金屬濾網"];
const AGITATION = [["none", "不攪"], ["bloom", "悶蒸時攪一下"], ["swirl", "最後輕搖"]] as const;
const PRESET_WATER = ["過濾水", "瓶裝水", "自己調"];

function Chevron() { return <svg className="cm-prep-chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.6 4.6 6 8l3.4-3.4" /></svg>; }

/** 每一排最後一顆「＋」：按了原地變成輸入框，打完按 Enter 或點別處就加進這一排並選起來（原型 v46 native.js）。 */
export function AddChip({ onAdd }: { onAdd(value: string): void }) {
  const [editing, setEditing] = useState(false), done = useRef(false);
  if (!editing) return <button type="button" className="cm-prep-chip-add" aria-label="自己新增" onClick={() => { done.current = false; setEditing(true); }}>＋</button>;
  const finish = (input: HTMLInputElement) => { if (done.current) return; done.current = true; const value = input.value.trim().slice(0, 40); setEditing(false); if (value) onAdd(value); };
  return <label className="cm-prep-chip-inp"><input autoFocus placeholder="輸入名稱" enterKeyHint="done" maxLength={40} aria-label="自己新增的名稱"
    onBlur={event => finish(event.currentTarget)}
    onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } if (event.key === "Escape") { event.currentTarget.value = ""; event.currentTarget.blur(); } }} /></label>;
}

/** − 數字 ＋：按一下改一格，按住會連續改，數字本身可以左右滑。 */
export function Step({ label, unit, value, onStep, big }: { label: string; unit: string; value: ReactNode; onStep(direction: -1 | 1): void; big?: boolean }) {
  const latest = useRef(onStep), hold = useRef<{ timer: ReturnType<typeof setTimeout> | null; held: boolean }>({ timer: null, held: false });
  const scrub = useRef<{ x: number; id: number; hist: Array<[number, number]> } | null>(null), coast = useRef<number | null>(null);
  useEffect(() => { latest.current = onStep; });
  useEffect(() => () => { stop(); if (coast.current !== null) cancelAnimationFrame(coast.current); }, []);
  function stop() { const h = hold.current; if (h.timer) clearTimeout(h.timer); h.timer = null; }
  /** 按住越按越快（原型：380ms 後開始，每下間隔從 140ms 縮到 45ms）。 */
  function press(direction: -1 | 1) {
    stop(); hold.current.held = false;
    let count = 0;
    const repeat = () => { hold.current.held = true; latest.current(direction); count += 1; hold.current.timer = setTimeout(repeat, Math.max(45, 140 - count * 9)); };
    hold.current.timer = setTimeout(repeat, 380);
  }
  /** 數字甩一下會繼續滑一段再慢慢停（原型 native.js 的慣性）。 */
  function fling(hist: Array<[number, number]>, element: HTMLElement) {
    if (hist.length < 2) return;
    const [x0, t0] = hist[0], [x1, t1] = hist[hist.length - 1];
    let speed = (x1 - x0) / Math.max(16, t1 - t0);
    if (Math.abs(speed) < .45) return;
    speed = Math.max(-3, Math.min(3, speed));
    let acc = 0, last = performance.now();
    element.dataset.coast = "";
    const run = (now: number) => {
      const dt = now - last; last = now; acc += speed * dt; speed *= Math.pow(.93, dt / 16);
      while (Math.abs(acc) >= 22) { const d = acc > 0 ? 1 : -1; latest.current(d); acc -= d * 22; }
      if (Math.abs(speed) > .06) coast.current = requestAnimationFrame(run); else { coast.current = null; delete element.dataset.coast; }
    };
    coast.current = requestAnimationFrame(run);
  }
  const button = (direction: -1 | 1) => <button type="button" className="cm-prep-sb" aria-label={`${label}${direction < 0 ? "減少" : "增加"}`}
    onPointerDown={() => press(direction)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
    onClick={() => { if (hold.current.held) { hold.current.held = false; return; } onStep(direction); }}>
    <svg viewBox="0 0 12 12" aria-hidden="true"><path d={direction < 0 ? "M2 6h8" : "M2 6h8M6 2v8"} /></svg>
  </button>;
  return <span className="cm-prep-stp">
    {button(-1)}
    <span className={big ? "cm-prep-val cm-prep-val-big" : "cm-prep-val"} aria-live="polite"
      onPointerDown={event => { if (coast.current !== null) { cancelAnimationFrame(coast.current); coast.current = null; } scrub.current = { x: event.clientX, id: event.pointerId, hist: [[event.clientX, performance.now()]] }; event.currentTarget.setPointerCapture(event.pointerId); event.currentTarget.dataset.scrub = ""; }}
      onPointerMove={event => { const s = scrub.current; if (!s || s.id !== event.pointerId) return; s.hist.push([event.clientX, performance.now()]); if (s.hist.length > 6) s.hist.shift(); const dx = event.clientX - s.x; if (Math.abs(dx) >= 14) { s.x = event.clientX; onStep(dx > 0 ? 1 : -1); } }}
      onPointerUp={event => { const s = scrub.current; scrub.current = null; delete event.currentTarget.dataset.scrub; if (s) fling(s.hist, event.currentTarget); }}
      onPointerCancel={event => { scrub.current = null; delete event.currentTarget.dataset.scrub; }}>
      {value}<small>{unit}</small>
    </span>
    {button(1)}
  </span>;
}

export function PreparationControls({ seed, onChange, recipes, onRecipe, starter = null, onBean, onClearBean }: { seed: PreparationSeed; onChange(seed: PreparationSeed): void; recipes: Recipe[]; onRecipe(recipe: Recipe): void; starter?: BeanStarter | null; onBean?(bean: BeanRecord): void; onClearBean?(): void }) {
  const [why, setWhy] = useState(false);
  const [locked, setLocked] = useState(true);
  const [settingNotice, setSettingNotice] = useState<string | null>(null), [preview, setPreview] = useState<GrindSetting | null>(null);
  const [more, setMore] = useState(false), [customGrinders, setCustomGrinders] = useState<string[]>([]), [customDrippers, setCustomDrippers] = useState<string[]>([]), [customAccessories, setCustomAccessories] = useState<string[]>([]);
  const [customPapers, setCustomPapers] = useState<string[]>([]), [customWater, setCustomWater] = useState<string[]>([]);
  const [goalText, setGoalText] = useState(() => parseBrewGoal(seed.snapshot.userGoal).text);
  const [listening, setListening] = useState(false), [voiceNote, setVoiceNote] = useState<string | null>(null);
  const dictation = useRef<WebDictationAdapter | null>(null), onDictated = useRef<(text: string) => void>(noop);
  useEffect(() => () => dictation.current?.dispose(), []);
  const s = seed.snapshot, gear = s.equipment;
  function patch(change: (snapshot: BrewRecipeSnapshot) => void) { const next = structuredClone(seed); change(next.snapshot); onChange({ ...next, ...synchronizePreparation(next) }); }
  function equipment(snapshot: BrewRecipeSnapshot) { return snapshot.equipment ??= { dripper: snapshot.dripper.value }; }

  /* 這杯想要 */
  const goal = parseBrewGoal(s.userGoal);
  const setGoal = (chips: string[], text: string) => patch(snapshot => { const value = composeBrewGoal({ chips, text }); if (value) snapshot.userGoal = value; else delete snapshot.userGoal; });
  useEffect(() => { onDictated.current = text => { const next = [goalText.trim(), text].filter(Boolean).join("，").slice(0, BREW_GOAL_MAX); setGoalText(next); setGoal(goal.chips, next); }; });
  function listen() {
    if (listening) { dictation.current?.stop(); return; }
    dictation.current ??= new WebDictationAdapter(text => onDictated.current(text), () => setListening(false));
    if (!dictation.current.supported) { setVoiceNote("這個瀏覽器不能用說的，請直接打字。"); return; }
    setVoiceNote(null); setListening(dictation.current.start());
  }

  /* 粉水比：鎖住時改一個、另一個跟著變；沒鎖時只改動到的那個。 */
  const amounts = { dose: s.doseGrams.value, water: s.totalWaterGrams.value, doseFixed: !locked, waterFixed: !locked };
  const defaults = { dose: s.doseGrams.recipeDefault, water: s.totalWaterGrams.recipeDefault };
  const changed = isRatioChanged(amounts, defaults);
  function amount(field: "dose" | "water", value: number) { onChange(applyPrepareAmounts(seed, changePrepareAmount(amounts, field, value))); }

  /* 研磨 */
  const definition = grinderDefinition(gear?.grinderId ?? gear?.grinder ?? "custom:unspecified", gear?.grinder ?? "自訂磨豆機");
  function grinder(value: string) {
    const selected = grinderDefinition(value); patch(snapshot => {
      const g = equipment(snapshot); g.grinder = selected.name; g.grinderId = selected.id;
      const candidate = switchGrinderSetting(snapshot.grind, selected.id);
      if (definition.format !== selected.format || (snapshot.grind !== undefined && candidate === undefined)) { delete snapshot.grind; delete g.grinderSetting; if (snapshot.grindDescription) snapshot.grindDescription.value = ""; setSettingNotice("刻度格式不同，請重新設定"); }
      else if (candidate) snapshot.grind = candidate;
    });
  }
  const grinderOptions = unique([...grinders.map(g => g.name), gear?.grinder ?? "", ...customGrinders]);
  function cycleGrinder(direction: -1 | 1) { const names = grinderOptions.map(option => option.value); if (!names.length) return; const index = names.indexOf(gear?.grinder ?? ""); grinder(names[(index + direction + names.length) % names.length]); }
  function setGrind(value: GrindSetting | undefined) { patch(snapshot => { snapshot.grind = value; if (!value) { delete equipment(snapshot).grinderSetting; if (snapshot.grindDescription) snapshot.grindDescription.value = ""; } setSettingNotice(null); }); }
  const shownGrind = preview ?? s.grind;
  const recipeGrind = s.grindDescription?.recipeDefault;
  const grindStatus = settingNotice ?? (!s.grind && definition.format !== "number" ? copy.slideToSet : recipeGrind && s.grindDescription?.value !== recipeGrind ? `${copy.recipeGrind}${recipeGrind}` : recipeGrind ? copy.recipeOriginal : " ");

  /* 器材 */
  const dripperOptions = unique([s.dripper.value, ...recipes.map(recipe => recipe.currentVersion.dripper), ...customDrippers]);
  const setDripper = (value: string) => patch(snapshot => { snapshot.dripper.value = value; snapshot.dripper.source = value === snapshot.dripper.recipeDefault ? "recipe_default" : "user_override"; equipment(snapshot).dripper = value; });
  const accessories = gear?.accessories ?? [];
  const accessoryOptions = [...new Set([...PRESET_ACCESSORIES, ...accessories, ...customAccessories])];
  function accessory(value: string) { patch(snapshot => { const g = equipment(snapshot), previous = g.accessories ?? []; g.accessories = previous.includes(value) ? previous.filter(item => item !== value) : [...previous, value]; }); }

  /* 豆子 */
  const bean = s.bean, roastDays = roastAgeDays(bean?.roastDate, new Date());
  const meta = [bean?.roaster, bean?.roastLevel, bean?.process].filter(Boolean).join(" · ");
  const clearBean = () => { onClearBean?.(); const next = structuredClone(seed); delete next.beanId; delete next.snapshot.bean; onChange({ ...next, ...synchronizePreparation(next) }); };
  const pickBean = (trigger: ReactNode) => <BeanPicker name={bean?.name} beanId={seed.beanId} onSelect={selected => { setWhy(false); if (onBean) onBean(selected); else onChange(selectPreparationBean(seed, selected)); }} onClear={clearBean}>{trigger}</BeanPicker>;

  const totalWater = s.totalWaterGrams.value, expected = s.expectedTimeSeconds.value;
  const iced = (s.brewTemperatureMode ?? "hot") === "iced";
  const waterOptions = [...new Set([...PRESET_WATER, ...(s.water ? [s.water] : []), ...customWater])];
  const paperOptions = [...new Set([...PRESET_PAPERS, ...(gear?.filterPaper ? [gear.filterPaper] : []), ...customPapers])];
  const sourceRecipe = recipes.find(recipe => recipe.id === (s.sourceRecipeId ?? seed.plan.sourceRecipeId))?.currentVersion;
  const restored = sourceRecipe ? restorePours(sourceRecipe.steps, sourceRecipe.totalWaterGrams, totalWater) : null;

  return <>
    <div className="cm-prep-hero" aria-hidden="true"><Image src="/images/prepare-cover.jpg" alt="" fill priority unoptimized sizes="440px" /></div>
    <div className="cm-prep-bean">
      {bean
        ? pickBean(<BeanBag beanId={seed.beanId} className="cm-prep-bag" name={bean.name} />)
        : pickBean(<span className="cm-prep-pickbean"><b aria-hidden="true">＋</b>選今天的豆子</span>)}
    </div>
    {roastDays !== null && <span className="cm-prep-hnote" aria-hidden="true">烘焙後 {roastDays} 天</span>}

    <div className="cm-prep-pad">
      <p className="cm-prep-kick">{bean?.name ?? "今天沖"}</p>
      {(() => {
        const recipePicker = <PreparePicker label="換沖法" more={{ label: "發現更多配方", hint: "看大家怎麼沖", href: "/discover#cm-dc-classic" }} value={seed.plan.sourceRecipeId} options={recipes.map(recipe => ({ value: recipe.id, label: recipe.currentVersion.title }))} extraContent={<RecipeChoiceList recipes={recipes} value={seed.plan.sourceRecipeId} onPick={onRecipe} />} onChange={value => { const selected = recipes.find(recipe => recipe.id === value); if (selected) onRecipe(selected); }} onClose={noop}><span>{s.title}</span><Chevron /></PreparePicker>;
        const dripperPicker = <PreparePicker label="換濾杯" value={s.dripper.value} options={dripperOptions} searchable addLabel={copy.addDripper} onAdd={value => { setCustomDrippers(previous => [...previous, value]); setDripper(value); }} more={{ label: "發現更多濾杯", hint: "新的、少見的", items: MORE_DRIPPERS, has: name => dripperOptions.some(option => option.value === name), onPick: name => setCustomDrippers(previous => [...previous, name]) }} onChange={setDripper} onClose={noop}><span>{s.dripper.value}</span><Chevron /></PreparePicker>;
        // 原型 v46：上面一行小字是豆名（沒豆子就是「今天沖」），沖法當大標題，濾杯跟在旁邊。
        return <><h1 className="cm-prep-sr">{[bean?.name, s.title].filter(Boolean).join(" · ")}</h1><div className="cm-prep-mline cm-prep-head"><div className="cm-prep-title">{recipePicker}</div>{dripperPicker}</div></>;
      })()}
      {meta && <p className="cm-prep-meta">{meta}</p>}

      <section className="cm-prep-want" aria-label="這杯想要">
        <div className="cm-prep-gh"><h2>這杯想要</h2></div>
        <div className="cm-prep-tags">{BREW_GOAL_CHIPS.map(chip => <Chip key={chip} className="cm-prep-chip" pressed={goal.chips.includes(chip)} onPressedChange={() => { const next = toggleBrewGoalChip({ chips: goal.chips, text: goalText }, chip); setGoal(next.chips, goalText); }}>{chip}</Chip>)}</div>
        <label className={listening ? "cm-prep-say listen" : "cm-prep-say"}>
          <input value={goalText} maxLength={BREW_GOAL_MAX} enterKeyHint="done" aria-label="這杯想要，用一句話說" placeholder={listening ? "在聽…" : "說一句，例如：想喝冰的"}
            onChange={event => { setGoalText(event.target.value); setGoal(goal.chips, event.target.value); }}
            onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }} />
          <button type="button" className="cm-prep-mic" aria-label={listening ? "停止聆聽" : "用說的"} aria-pressed={listening} onClick={listen}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5.6" y="1.8" width="4.8" height="8" rx="2.4" /><path d="M3.4 7.6a4.6 4.6 0 0 0 9.2 0M8 12.2v2" /></svg>
          </button>
        </label>
        {voiceNote && <p className="cm-prep-hint" role="status">{voiceNote}</p>}
        {starter && <div key={starter.message} className="cm-prep-reply" role="status">
          <svg viewBox="0 0 26 22" aria-hidden="true"><path d="M3 2c1 7 5 12 14 14M12 12c1.8 1.4 3.3 2.7 4.6 4-1.6 1-3.2 2-4.8 3.2" /></svg>
          <p>{starter.message}<button type="button" className="cm-prep-why" aria-expanded={why} onClick={() => setWhy(value => !value)}>{why ? "收起" : "原因"}</button>
            <span className={why ? "cm-prep-whyt on" : "cm-prep-whyt"}>{starter.reason}</span></p>
        </div>}
      </section>

      <section className="cm-prep-grp" aria-label={copy.ratio}>
        <div className="cm-prep-gh"><h2><svg className="cm-prep-gi" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 4h14l-5.4 9h-3.2z" /><path d="M7.4 17h5.2" /></svg>{copy.ratio}</h2>
          <span className="r">{changed && <><s>{ratioText(defaults.dose, defaults.water)}</s><button type="button" className="cm-prep-restore" onClick={() => onChange(applyPrepareAmounts(seed, restorePrepareAmounts(amounts, defaults)))}>{copy.restore}</button></>}<em>{ratioText(amounts.dose, amounts.water)}</em>
            <button type="button" className="cm-prep-lock" role="switch" aria-checked={locked} aria-label="鎖定粉水比" onClick={() => setLocked(!locked)}><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4.2" y="9" width="11.6" height="8.4" rx="2" /><path className="sk" d="M7 9V6.6a3 3 0 0 1 6 0V9" /></svg></button></span></div>
        <div className="cm-prep-ratio">
          <RatioCup dose={s.doseGrams.value} water={totalWater} />
          <div>
            <div className="cm-prep-row"><span className="lab">{copy.water}</span><Step label={copy.water} unit="g" value={totalWater} onStep={d => amount("water", clamp(totalWater + d * 10, 10, 2000))} /></div>
            <div className="cm-prep-row"><span className="lab">{copy.dose}</span><Step label={copy.dose} unit="g" value={s.doseGrams.value} onStep={d => amount("dose", clamp(Math.round(s.doseGrams.value + d), 1, 100))} /></div>
          </div>
        </div>
      </section>

      <section className="cm-prep-grp" aria-label={copy.temperature}>
        <div className="cm-prep-row"><h2 className="cm-prep-h"><svg className="cm-prep-gi" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.6v9.2" /><circle cx="10" cy="14.4" r="2.8" /><path d="M13 5h2M13 8h2" /></svg>{copy.temperature}</h2>
          <Step label={copy.temperature} unit="°C" value={s.temperatureCelsius.value} onStep={d => patch(snapshot => { snapshot.temperatureCelsius.value = clamp(snapshot.temperatureCelsius.value + d, 60, 100); snapshot.temperatureCelsius.source = "user_override"; })} /></div>
      </section>

      <section className="cm-prep-grp" aria-label={copy.grind}>
        <div className="cm-prep-gh"><h2><svg className="cm-prep-gi" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 8h10l-1.2 9H6.2z" /><path d="M7 8V5.4h6V8M10 5.4V2.6h4" /></svg>{copy.grind}</h2>{(s.grindDescription?.value || recipeGrind) && <span className="r">{s.grindDescription?.value || recipeGrind}</span>}</div>
        <div className="cm-prep-row"><span className="lab">{copy.grinder}</span><span className="cm-prep-gsw">
          <button type="button" className="cm-prep-arw" aria-label="上一台磨豆機" onClick={() => cycleGrinder(-1)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.4 5.4 8l4.6 4.6" /></svg></button>
          <PreparePicker label={copy.grinder} value={gear?.grinder ?? ""} options={grinderOptions} searchable addLabel={copy.addGrinder} onAdd={value => { setCustomGrinders(previous => [...previous, value]); grinder(value); }} onChange={grinder} onClose={noop}><span className="cm-prep-gname">{gear?.grinder || copy.choose}</span></PreparePicker>
          <button type="button" className="cm-prep-arw" aria-label="下一台磨豆機" onClick={() => cycleGrinder(1)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.4 10.6 8 6 12.6" /></svg></button>
        </span></div>
        <div className="cm-prep-row"><span className="cm-prep-status" role="status">{grindStatus}</span>{definition.format === "number"
          ? <GrinderSettingPicker key={definition.id} definition={definition} value={s.grind} legacy={gear?.grinderSetting} onChange={setGrind} />
          : <strong className="cm-prep-gv">{shownGrind ? formatGrindSetting(shownGrind, false) : "—"}<small>{definition.unit}</small></strong>}</div>
        {definition.format !== "number" && <div className="cm-prep-dial"><GrindRulerDial key={definition.id} definition={definition} value={s.grind} onPreview={setPreview} onChange={value => { setPreview(null); setGrind(value); }} /></div>}
      </section>

      <div className={more ? "cm-prep-more open" : "cm-prep-more"}>
        <button type="button" className="cm-prep-more-btn" aria-expanded={more} onClick={() => setMore(!more)}><b>{copy.more}</b><span>濾紙 · 每段注水 · 水</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.4 6 8 10.6 12.6 6" /></svg></button>
        <div className="cm-prep-mbody"><div>
          <div className="cm-prep-mi"><div className="h">冷熱</div>
            <div className="cm-prep-seg" role="group" aria-label="冷熱">{(["hot", "iced"] as const).map(mode => <button key={mode} type="button" aria-pressed={(s.brewTemperatureMode ?? "hot") === mode} onClick={() => patch(snapshot => { snapshot.brewTemperatureMode = mode; if (mode === "hot") delete snapshot.iceGrams; else snapshot.iceGrams ??= 100; })}>{mode === "hot" ? copy.hot : copy.iced}</button>)}</div>
            {iced && <div className="cm-prep-row"><span className="lab">{copy.ice}</span><Step label={copy.ice} unit="g" value={s.iceGrams ?? 100} onStep={d => patch(snapshot => { snapshot.iceGrams = clamp((snapshot.iceGrams ?? 100) + d * 10, 5, 1000); })} /></div>}
          </div>
          <div className="cm-prep-mi"><div className="cm-prep-subh">器材</div>
            <div className="h">濾紙<span className="r">會影響流速</span></div>
            <div className="cm-prep-chips">
              {paperOptions.map(item => <Chip key={item} className="cm-prep-chip" pressed={gear?.filterPaper === item} onPressedChange={() => patch(snapshot => { const g = equipment(snapshot); if (g.filterPaper === item) delete g.filterPaper; else g.filterPaper = item; })}>{item}</Chip>)}
              <AddChip onAdd={value => { setCustomPapers(previous => [...previous, value]); patch(snapshot => { equipment(snapshot).filterPaper = value; }); }} />
            </div>
            <div className="h cm-prep-h2">配件<span className="r">放在濾杯裡的</span></div>
            <div className="cm-prep-chips">
              <Chip className="cm-prep-chip" pressed={accessories.length === 0} onPressedChange={() => patch(snapshot => { equipment(snapshot).accessories = []; })}>不加</Chip>
              {accessoryOptions.map(item => <Chip key={item} className="cm-prep-chip" pressed={accessories.includes(item)} onPressedChange={() => accessory(item)}>{item}</Chip>)}
              <AddChip onAdd={value => { setCustomAccessories(previous => [...previous, value]); accessory(value); }} />
            </div>
          </div>
          <div className="cm-prep-mi"><div className="cm-prep-subh">注水</div>
            <div className="h">每段注水<span className="r">{iced ? "熱水" : "總水量"} {totalWater} g · {s.steps.length} 段</span></div>
            <div className="cm-prep-pours">{s.steps.map(step => <div className="cm-prep-pour" key={step.id}>
              <span className="t">{step.title}</span>
              <span className="bar" aria-hidden="true"><i style={{ transform: `scaleX(${clamp(step.targetWaterGrams / totalWater, 0, 1)})` }} /></span>
              <span className="g">{step.targetWaterGrams}<small>g</small></span>
              <PreparePicker label={`${step.title} · ${copy.pour}`} value={step.pourMethod ?? ""} options={[{ value: "", label: copy.chooseMethod }, ...Object.entries(brewSheetCopy.pourMethods).map(([value, label]) => ({ value, label }))]} onClose={noop} onChange={value => patch(snapshot => { const current = snapshot.steps.find(item => item.id === step.id); if (!current) return; if (value === "") delete current.pourMethod; else { const match = pourMethodSchema.safeParse(value); if (match.success) current.pourMethod = match.data; } })}><span className="m">{step.pourMethod ? brewSheetCopy.pourMethods[step.pourMethod] : copy.chooseMethod}</span></PreparePicker>
            </div>)}</div>
            <div className="cm-prep-padd">
              <button type="button" onClick={() => patch(snapshot => { snapshot.steps = addPour(snapshot.steps, `pour-${Date.now().toString(36)}`); })}>＋ 加一段</button>
              <button type="button" disabled={s.steps.length <= 2} onClick={() => patch(snapshot => { snapshot.steps = removePour(snapshot.steps); })}>－ 少一段</button>
              {restored && !poursMatch(s.steps, restored) && <button type="button" className="rst" onClick={() => patch(snapshot => { snapshot.steps = restored; })}>照沖法還原</button>}
            </div>
            <div className="h cm-prep-h2">攪拌</div>
            <div className="cm-prep-chips">{AGITATION.map(([value, label]) => <Chip key={value} className="cm-prep-chip" pressed={s.agitation === value} onPressedChange={() => patch(snapshot => { if (snapshot.agitation === value) delete snapshot.agitation; else snapshot.agitation = value; })}>{label}</Chip>)}</div>
            <div className="cm-prep-row"><span className="lab">目標時間</span><Step label="目標時間" unit="" value={`${Math.floor(expected / 60)}:${String(expected % 60).padStart(2, "0")}`} onStep={d => patch(snapshot => { snapshot.expectedTimeSeconds.value = clamp(snapshot.expectedTimeSeconds.value + d * 5, 30, 1200); snapshot.expectedTimeSeconds.source = "user_override"; })} /></div>
          </div>
          <div className="cm-prep-mi"><div className="cm-prep-subh">水</div>
            <div className="h">用什麼水</div>
            <div className="cm-prep-chips">{waterOptions.map(item => <Chip key={item} className="cm-prep-chip" pressed={s.water === item} onPressedChange={() => patch(snapshot => { if (snapshot.water === item) delete snapshot.water; else snapshot.water = item; })}>{item}</Chip>)}
              <AddChip onAdd={value => { setCustomWater(previous => [...previous, value]); patch(snapshot => { snapshot.water = value; }); }} /></div>
            <div className="cm-prep-row"><span className="lab">TDS</span><Step label="TDS" unit={s.waterTds === undefined ? "" : "ppm"} value={s.waterTds ?? "不填"} onStep={d => patch(snapshot => { snapshot.waterTds = snapshot.waterTds === undefined ? 80 : clamp(snapshot.waterTds + d * 5, 0, 300); })} /></div>
            <p className="cm-prep-mhint">不知道就留「不填」，滑一下或按 ＋ 就會開始記{s.waterTds !== undefined && <button type="button" onClick={() => patch(snapshot => { delete snapshot.waterTds; })}>改回不填</button>}</p>
          </div>
          <div className="cm-prep-mi"><div className="h">今天的環境<span className="r">選填，之後可以對照</span></div>
            <div className="cm-prep-env">{([["roomTemperatureCelsius", "室溫", "°C", -10, 50], ["humidityPercent", "濕度", "%", 0, 100]] as const).map(([key, label, unit, min, max]) => <label key={key}><span>{label}</span>
              <input type="number" inputMode="decimal" min={min} max={max} placeholder="—" value={s[key] ?? ""} onChange={event => { const raw = event.target.value, value = Number(raw); patch(snapshot => { if (raw === "" || !Number.isFinite(value)) delete snapshot[key]; else snapshot[key] = clamp(value, min, max); }); }} /><i>{unit}</i></label>)}</div>
          </div>
          <div className="cm-prep-mi"><label className="cm-prep-notes"><span className="h">{copy.equipmentNotes}</span><textarea maxLength={300} value={gear?.notes ?? ""} placeholder="濾紙、水、其他想記的" onChange={event => patch(snapshot => { equipment(snapshot).notes = event.target.value; })} /></label></div>
        </div></div>
      </div>
    </div>
  </>;
}
