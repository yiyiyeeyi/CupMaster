"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { TopBar, TopBarIcon } from "./top-bar";
import { useRouter } from "next/navigation";
import { LocalBeanRepository } from "@/repositories/local-bean-repository";
import { selectPreparationBean } from "@/application/bean-service";
import { startWithBean } from "@/application/bean-starter";
import type { BeanStarter } from "@/domain/bean-starter";
import type { BeanRecord } from "@/domain/beans";
import { PreparationControls } from "./preparation-controls";
import { prepareCopy } from "./prepare-copy";
import { cancelBrewAdjustment } from "@/domain/brew-preparation";
import { beginnerRecipe, loadQuickPreparation, preparationFromRecipe, switchPreparationRecipe, type PreparationSeed } from "@/application/quick-preparation";
import { safePrepareReturnTo } from "@/domain/start-navigation";
import { startCopy } from "./start-copy";
import { BrewPreparationService } from "@/application/brew-preparation-service";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { LocalUserRecipeRepository } from "@/repositories/local-user-recipe-repository";
import { LocalBrewPreparationRepository } from "@/repositories/local-brew-preparation-repository";
import { LocalBrewingHabitsRepository } from "@/repositories/local-brewing-habits-repository";
import type { BrewingHabits } from "@/domain/brewing-habits";
import { preparationCopy as copy } from "./brew-preparation-copy";
import type { Recipe } from "@/domain";
import { Button } from "../../design/base-ui/components/Button";
import { expandIntoBrew } from "./start-expand";
const emptyRecipes: Recipe[] = [];

export function BrewPreparationForm({ beanId, sourceBrewId, recommendationId, preparationId, recipe, recipes = emptyRecipes, quick = false, returnTo }: { beanId?:string; sourceBrewId?: string; recommendationId?: string; preparationId?: string; recipe?: Recipe; recipes?: Recipe[]; quick?: boolean; returnTo?: string }) {
  const router = useRouter(), lock = useRef(false);
  const [seed, setSeed] = useState<PreparationSeed | null>(null), [error, setError] = useState<string | null>(null), [outdated, setOutdated] = useState(false);
  const [notice, setNotice] = useState<string | null>(null), [switched, setSwitched] = useState(false), [kept, setKept] = useState(0);
  // 依這包豆子給的起手配方（規則，不用 AI）：只在全新的一杯時套用，照某一杯或存好的準備進來就不動
  const [starter, setStarter] = useState<BeanStarter | null>(null), fresh = !sourceBrewId && !preparationId && !recommendationId;
  const [service] = useState(() => new BrewPreparationService(new LocalBrewRepository(), new LocalBrewPreparationRepository()));
  const savedId = useRef<string | null>(preparationId ?? null);
  // 我的配方存在這支手機上：載入後放進「換沖法」裡一起選
  const [mine, setMine] = useState<Recipe[]>([]);
  useEffect(() => { const timer = window.setTimeout(() => { const read = new LocalUserRecipeRepository().list(); if (read.ok) setMine(read.value); }, 0); return () => window.clearTimeout(timer); }, []);
  // 沖煮習慣 are optional defaults; unreadable habits fall back to the recipe silently.
  const habits = useRef<BrewingHabits | null>(null);
  useEffect(() => { const timer = window.setTimeout(() => {
    savedId.current = preparationId ?? null;
    const read = new LocalBrewingHabitsRepository().load(); habits.current = read.ok ? read.value : null;
    setError(null); setNotice(null); setSwitched(false); setOutdated(false);
    setStarter(null);
    const withBean=(value:PreparationSeed)=>{if(!beanId)return value;const beans=new LocalBeanRepository().read();const bean=beans.ok?beans.value.beans.find(bean=>bean.id===beanId && !bean.deletedAt):null;if(!bean){setNotice("讀不到這包豆子，可以不選豆子直接沖。");return value;}const picked=selectPreparationBean(value,bean);if(!fresh||!beans.ok)return picked;const started=startWithBean(picked,bean,beans.value.beans,readBrews());setStarter(started.starter);return started.seed;};
    if (recipe) { setSeed(withBean(preparationFromRecipe(recipe, habits.current))); return; }
    if (quick) { const result = loadQuickPreparation(new LocalBrewRepository(), recipes, habits.current); if (result.ok) { setSeed(withBean(result.value)); if(result.notice)setNotice(result.notice); } else { setSeed(null); setError(result.message); } return; }
    const result = service.load({ sourceBrewId, recommendationId, preparationId });
    if (result.ok) { setSeed(withBean({ ...result.value, ...(preparationId && { sourcePreparationId: preparationId }) })); setOutdated(result.outdated); } else { setSeed(null); setError(result.message); }
  }, 0); return () => window.clearTimeout(timer); }, [beanId, sourceBrewId, recommendationId, preparationId, service, recipe, recipes, quick, fresh]);
  function pickBean(bean: BeanRecord) {
    if (!seed) return; const picked = selectPreparationBean(seed, bean);
    if (!fresh) { setSeed(picked); return; }
    const beans = new LocalBeanRepository().read(), started = startWithBean(picked, bean, beans.ok ? beans.value.beans : [bean], readBrews());
    setSeed(started.seed); setStarter(started.starter);
  }
  function start(saveOnly = false) {
    if (!seed || lock.current) return; lock.current = true;
    if (saveOnly) {
      const id = savedId.current ?? crypto.randomUUID(); savedId.current = id;
      const result = new LocalBrewPreparationRepository().save(seed, id, new Date().toISOString());
      if (result.ok) setKept(Date.now()); else setError(result.message);
    } else { const result = service.create(seed, seed.sourcePreparationId); if (result.ok) { const to = `/brew/${result.value.id}`; const button = document.querySelector<HTMLElement>(".cm-prep-cta"); if (button) expandIntoBrew(button, () => router.push(to)); else router.push(to); return; } else setError(result.message); }
    lock.current = false;
  }
  const back = returnTo ? safePrepareReturnTo(returnTo) : quick ? "/discover" : recipe ? `/recipes/${recipe.id}` : sourceBrewId ? `/journal/${sourceBrewId}${recommendationId ? "/analysis" : ""}` : "/journal";
  // 讀取中只是一張白紙（不寫字、不出現英文標題）；讀不到才說原因
  if (!seed && !error) return <main className="state-page" aria-busy="true"><p className="cm-sr" role="status">{copy.loading}</p></main>;
  if (!seed) return <main className="state-page cm-state"><p role="alert">{error}</p>{quick && error && beginnerRecipe(recipes) && <button type="button" className="secondary-button" onClick={() => { const fallback = beginnerRecipe(recipes); if (fallback) { setSeed(preparationFromRecipe(fallback, habits.current)); setNotice(error); setError(null); } }}>{startCopy.useBeginner}</button>}<Link className="cm-state-back" href={back}>返回</Link></main>;
  return <main className="cm-prep">
    <PrepareTopBar back={back} title={seed.snapshot.bean?.name ?? seed.snapshot.title}>
      <button type="button" className={kept ? "cm-tb-btn on" : "cm-tb-btn"} aria-label={prepareCopy.saveLater} onClick={() => start(true)}>{TopBarIcon.save}</button>
    </PrepareTopBar>
    {kept > 0 && <p key={kept} className="cm-tb-toast" role="status">存起來了</p>}
    <form onSubmit={event=>{event.preventDefault();start();}}>
      <PreparationControls key={seed.plan.sourceRecipeId+":"+seed.snapshot.sourceRecipeVersion} seed={seed} onChange={setSeed} starter={starter} onBean={pickBean} onClearBean={() => setStarter(null)} recipes={[...(recipes.length?recipes:[]), ...(recipe?[recipe]:[]), ...mine].filter((item, index, list) => list.findIndex(other => other.id === item.id) === index)} onRecipe={selected=>{setSeed(switchPreparationRecipe(seed,selected,habits.current));setSwitched(true);setOutdated(false);setError(null);}} />
      <div className="cm-prep-pad cm-prep-notes-area">
        {switched && <p className="cm-prep-hint" role="status">{startCopy.switched}</p>}
        {notice && <p className="cm-prep-hint" role="status">{notice}</p>}
        {outdated && <p className="cm-prep-hint">{copy.outdated}</p>}
        {error && <p className="cm-prep-error" role="alert">{error}</p>}
        {seed.appliedAdjustment && <aside className="cm-prep-applied"><strong>{copy.applied}</strong><p>{seed.appliedAdjustment.adjustment.description}</p><button type="button" className="cm-prep-textbtn" onClick={()=>setSeed(cancelBrewAdjustment(seed))}>{copy.cancel}</button></aside>}
        {switched && preparationId && <p className="cm-prep-hint" role="status">{startCopy.updatePreparation}</p>}
      </div>
      <div className="cm-prep-fade" aria-hidden="true" />
      {fresh && <Link className="cm-prep-free" href="/brew/free">先沖，之後再補</Link>}
      <Button type="submit" size="lg" block className="cm-prep-cta">開始沖<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h12M10.5 4.5 15 9l-4.5 4.5" /></svg></Button>
    </form>
  </main>;
}

/** 這支手機上沖過的每一杯；讀不到就當作沒沖過。 */
function readBrews() { const read = new LocalBrewRepository().listAll(); return read.ok ? read.value : []; }

/** 準備頁的頂部列：照片頁首上的圓返回鍵；捲下去後豆名／沖法縮成中間的小標題。右邊可以放「存起來」。 */
export function PrepareTopBar({ back, title, children }: { back: string; title: string; children?: ReactNode }) {
  return <TopBar back={{ href: back, label: "返回" }} title={title} tone="photo" spacer={false}>{children}</TopBar>;
}
