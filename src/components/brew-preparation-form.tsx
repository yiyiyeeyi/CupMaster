"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LocalBeanRepository } from "@/repositories/local-bean-repository";
import { selectPreparationBean } from "@/application/bean-service";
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
  const [notice, setNotice] = useState<string | null>(null), [switched, setSwitched] = useState(false);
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
    const withBean=(value:PreparationSeed)=>{if(!beanId)return value;const beans=new LocalBeanRepository().read();const bean=beans.ok?beans.value.beans.find(bean=>bean.id===beanId && !bean.deletedAt):null;if(!bean){setNotice("這包豆子目前無法選取，仍可直接沖煮。");return value;}return selectPreparationBean(value,bean);};
    if (recipe) { setSeed(withBean(preparationFromRecipe(recipe, habits.current))); return; }
    if (quick) { const result = loadQuickPreparation(new LocalBrewRepository(), recipes, habits.current); if (result.ok) { setSeed(withBean(result.value)); if(result.notice)setNotice(result.notice); } else { setSeed(null); setError(result.message); } return; }
    const result = service.load({ sourceBrewId, recommendationId, preparationId });
    if (result.ok) { setSeed(withBean({ ...result.value, ...(preparationId && { sourcePreparationId: preparationId }) })); setOutdated(result.outdated); } else { setSeed(null); setError(result.message); }
  }, 0); return () => window.clearTimeout(timer); }, [beanId, sourceBrewId, recommendationId, preparationId, service, recipe, recipes, quick]);
  function start(saveOnly = false) {
    if (!seed || lock.current) return; lock.current = true;
    if (saveOnly) {
      const id = savedId.current ?? crypto.randomUUID(); savedId.current = id;
      const result = new LocalBrewPreparationRepository().save(seed, id, new Date().toISOString());
      if (result.ok) { router.push("/journal"); return; } else setError(result.message);
    } else { const result = service.create(seed, seed.sourcePreparationId); if (result.ok) { const to = `/brew/${result.value.id}`; const button = document.querySelector<HTMLElement>(".cm-prep-cta"); if (button) expandIntoBrew(button, () => router.push(to)); else router.push(to); return; } else setError(result.message); }
    lock.current = false;
  }
  const back = returnTo ? safePrepareReturnTo(returnTo) : quick ? "/discover" : recipe ? `/recipes/${recipe.id}` : sourceBrewId ? `/journal/${sourceBrewId}${recommendationId ? "/analysis" : ""}` : "/journal";
  if (!seed) return <main className="state-page"><h1>Quick Prepare</h1><p role="status">{error ?? copy.loading}</p>{quick && error && beginnerRecipe(recipes) && <button type="button" className="secondary-button" onClick={() => { const fallback = beginnerRecipe(recipes); if (fallback) { setSeed(preparationFromRecipe(fallback, habits.current)); setNotice(error); setError(null); } }}>{startCopy.useBeginner}</button>}<Link href={back}>←</Link></main>;
  return <main className="cm-prep">
    <PrepareTopBar back={back} title={seed.snapshot.bean?.name ?? seed.snapshot.title} />
    <form onSubmit={event=>{event.preventDefault();start();}}>
      <PreparationControls key={seed.plan.sourceRecipeId+":"+seed.snapshot.sourceRecipeVersion} seed={seed} onChange={setSeed} recipes={[...(recipes.length?recipes:[]), ...(recipe?[recipe]:[]), ...mine].filter((item, index, list) => list.findIndex(other => other.id === item.id) === index)} onRecipe={selected=>{setSeed(switchPreparationRecipe(seed,selected,habits.current));setSwitched(true);setOutdated(false);setError(null);}} />
      <div className="cm-prep-pad cm-prep-notes-area">
        {switched && <p className="cm-prep-hint" role="status">{startCopy.switched}</p>}
        {notice && <p className="cm-prep-hint" role="status">{notice}</p>}
        {outdated && <p className="cm-prep-hint">{copy.outdated}</p>}
        {error && <p className="cm-prep-error" role="alert">{error}</p>}
        {seed.appliedAdjustment && <aside className="cm-prep-applied"><strong>{copy.applied}</strong><p>{seed.appliedAdjustment.adjustment.description}</p><button type="button" className="cm-prep-textbtn" onClick={()=>setSeed(cancelBrewAdjustment(seed))}>{copy.cancel}</button></aside>}
        {switched && preparationId && <p className="cm-prep-hint" role="status">{startCopy.updatePreparation}</p>}
        <button className="cm-prep-textbtn cm-prep-save" type="button" onClick={()=>start(true)}>{prepareCopy.saveLater}</button>
      </div>
      <div className="cm-prep-fade" aria-hidden="true" />
      <Button type="submit" size="lg" block className="cm-prep-cta">開始沖<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h12M10.5 4.5 15 9l-4.5 4.5" /></svg></Button>
    </form>
  </main>;
}

/** 頂部列：返回固定在上面，往下捲時豆名／沖法收成小標題。 */
export function PrepareTopBar({ back, title }: { back: string; title: string }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const update = () => { const p = Math.min(1, Math.max(0, (window.scrollY - 150) / 70)); bar.current?.style.setProperty("--p", String(p)); bar.current?.toggleAttribute("data-solid", p > .5); };
    update(); window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return <div ref={bar} className="cm-prep-cbar"><Link href={back} className="cm-prep-nb" aria-label="返回"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" /></svg></Link><span className="cm-prep-ct" aria-hidden="true">{title}</span></div>;
}
