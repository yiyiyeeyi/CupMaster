"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Recipe } from "@/domain";
import { loadBrewHome, type BrewCard, type BrewHome as Home } from "@/application/brew-home";
import { BrewPreparationService } from "@/application/brew-preparation-service";
import { preparationFromRecipe } from "@/application/quick-preparation";
import { LocalBeanRepository } from "@/repositories/local-bean-repository";
import { LocalBrewPreparationRepository } from "@/repositories/local-brew-preparation-repository";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { LocalBrewingHabitsRepository } from "@/repositories/local-brewing-habits-repository";
import { Button } from "../../design/base-ui/components/Button";
import { BeanBag } from "./bean-bag";
import { useBrewPhoto } from "./cup-picture";
import { expandIntoBrew } from "./start-expand";
import "./brew-home.css";

/** 沖煮：左右滑挑一杯沖過的，按「開始沖煮」就照那杯沖；＋是自己沖，直接開鏡頭。 */
export function BrewHome({ recipes }: { recipes: Recipe[] }) {
  const router = useRouter(), rail = useRef<HTMLUListElement>(null), shelf = useRef<HTMLUListElement>(null), lock = useRef(false);
  const [home, setHome] = useState<Home | null>(null), [at, setAt] = useState(0), [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = () => setHome(loadBrewHome(new LocalBrewRepository(), new LocalBeanRepository(), recipes));
    const timer = window.setTimeout(load, 0);
    window.addEventListener("storage", load); window.addEventListener("pageshow", load);
    return () => { window.clearTimeout(timer); window.removeEventListener("storage", load); window.removeEventListener("pageshow", load); };
  }, [recipes]);

  const card = home?.cards[Math.min(at, home.cards.length - 1)];
  // 豆架跟著照片走：現在這杯的那包捲進來
  useEffect(() => {
    const row = shelf.current, bag = row?.querySelector<HTMLElement>("[data-on]");
    if (!row || !bag) return;
    const left = bag.offsetLeft - (row.clientWidth - bag.offsetWidth) / 2;
    row.scrollTo({ left, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [card?.beanId]);

  function onScroll() {
    const row = rail.current, first = row?.children[0], second = row?.children[1];
    if (!row || !(first instanceof HTMLElement) || !(second instanceof HTMLElement)) return;
    setAt(Math.max(0, Math.min(row.children.length - 1, Math.round(row.scrollLeft / (second.offsetLeft - first.offsetLeft)))));
    setError(null);
  }
  function show(index: number) {
    const row = rail.current, item = row?.children[index], first = row?.children[0];
    if (!row || !(item instanceof HTMLElement) || !(first instanceof HTMLElement)) return;
    row.scrollTo({ left: item.offsetLeft - first.offsetLeft, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  function start(from: HTMLElement) {
    if (!card || lock.current) return;
    if (card.kind === "free") { expandIntoBrew(from, () => router.push(`/brew/free?from=${encodeURIComponent(card.id)}`)); return; }
    lock.current = true;
    const service = new BrewPreparationService(new LocalBrewRepository(), new LocalBrewPreparationRepository()), recipe = recipes.find(item => item.id === card.id), habits = new LocalBrewingHabitsRepository().load();
    const seed = card.kind === "cup" ? service.load({ sourceBrewId: card.id }) : recipe ? { ok: true as const, value: preparationFromRecipe(recipe, habits.ok ? habits.value : null) } : { ok: false as const, message: "找不到這個配方。" };
    const made = seed.ok ? service.create(seed.value) : seed;
    if (!made.ok) { setError(made.message); lock.current = false; return; }
    expandIntoBrew(from, () => router.push(`/brew/${encodeURIComponent(made.value.id)}`));
  }

  return <main className="cm-bh" aria-busy={!home || undefined}>
    <header className="cm-bh-top"><h1>沖煮</h1><Link href="/brew/free" aria-label="自己沖"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg></Link></header>
    {home && card && <>
      <ul className="cm-bh-rail" ref={rail} onScroll={onScroll} aria-label={card.kind === "recipe" ? "經典配方" : "沖過的杯子"}>
        {home.cards.map((item, index) => <li key={item.key} aria-current={item === card || undefined} onClick={() => { if (item !== card) show(index); }}><CardPicture card={item} near={Math.abs(index - at) < 3} /></li>)}
      </ul>
      <Link className="cm-bh-tx" href={adjustHref(card)} aria-label={`${card.title}，${card.line}。${card.kind === "free" ? "看這一杯" : "改一改再沖"}`}><b>{card.title}</b><small>{card.line}</small></Link>
      {home.bags.length > 0 && <div className="cm-bh-sh"><ul ref={shelf} aria-label="豆子">
        {home.bags.map(bag => { const on = bag.id === card.beanId; return <li key={bag.id} data-on={on ? "" : undefined}>{bag.card === null
          ? <Link href={`/brew/prepare?beanId=${encodeURIComponent(bag.id)}&returnTo=%2Fbrew`} aria-label={`沖「${bag.name}」`}><BeanBag beanId={bag.id} name={bag.name} /></Link>
          : <button type="button" aria-pressed={on} aria-label={`「${bag.name}」最近那杯`} onClick={() => { if (bag.card !== null) show(bag.card); }}><BeanBag beanId={bag.id} name={bag.name} /></button>}</li>; })}
      </ul></div>}
      {error && <p className="cm-bh-err" role="alert">{error}</p>}
      <Button type="button" size="lg" block className="cm-bh-go" onClick={event => start(event.currentTarget)}>開始沖煮</Button>
    </>}
  </main>;
}

/** 點名字：照這杯的數字改一改再沖；自己沖的沒有配方可以改，就看那一杯。 */
const adjustHref = (card: BrewCard) => card.kind === "recipe" ? `/recipes/${encodeURIComponent(card.id)}` : card.kind === "free" ? `/journal/${encodeURIComponent(card.id)}` : `/brew/prepare?sourceBrewId=${encodeURIComponent(card.id)}&returnTo=%2Fbrew`;

/** 有照片放照片；沒照片的放那包豆子；配方還沒有人沖過，放粉水比。 */
function CardPicture({ card, near }: { card: BrewCard; near: boolean }) {
  const photo = useBrewPhoto(near && card.kind !== "recipe" ? card.id : null);
  return <div className="cm-bh-card" data-photo={photo ? "" : undefined}>
    {/* eslint-disable-next-line @next/next/no-img-element -- 手機本機的 blob 圖，不經 next/image。 */}
    {photo ? <img src={photo} alt="" draggable={false} /> : card.kind === "recipe" ? <span className="cm-bh-ratio">{card.ratio}</span> : <BeanBag beanId={card.beanId} name={card.beanName ?? ""} />}
    {card.word && <span className="cm-bh-word">{card.word}</span>}
  </div>;
}
