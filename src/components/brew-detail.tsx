"use client";
import { isUserRecipeId } from "@/domain/user-recipe";
import Link from "next/link";
import { TopBar, TopBarIcon } from "./top-bar";
import { useEffect, useState } from "react";
import type { Brew, BrewRecipeSnapshot } from "@/domain";
import { CupPicture } from "./cup-picture";
import { BrewVideoPlayer } from "./brew-video-player";
import { formatGrindSetting, grindSettingGrinderName } from "@/domain/grinders";
import { journalTimeOfDay } from "@/domain/journal-week";
import { brewNumbers, isFreeBrew } from "@/domain/free-brew";
import { filterLabel } from "@/domain/free-brew-notes";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { BeanBag } from "./bean-bag";
import { useCupSharing } from "./share-cup-toggle";
import { CuppingChange } from "./tasting-modes";
import { CUPPING_PHASES, cooledLine } from "@/domain/cup-tasting";
import { cupCopy as copy } from "./cup-copy";
import "./cup-v46.css";
import { cupTasteWords } from "@/domain/cup-tasting";

type State = { status: "loading" } | { status: "ready"; brew: Brew; notice?: string } | { status: "missing"; message: string };
const Arrow = () => <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.4 10.6 8 6 12.6" /></svg>;

const AGITATION_LABEL = { none: "不攪", bloom: "悶蒸時攪一下", swirl: "最後輕搖" } as const;
/** 準備頁「更多設定」記下的：濾紙、配件、攪拌、水。沒記的就不寫。 */
function brewExtras(s: BrewRecipeSnapshot): string {
  return [s.equipment?.filterPaper && `濾紙 ${s.equipment.filterPaper}`, s.equipment?.accessories?.length ? `加 ${s.equipment.accessories.join("、")}` : "",
    s.agitation && AGITATION_LABEL[s.agitation], s.water || s.waterTds !== undefined ? `${s.water ?? "水"}${s.waterTds !== undefined ? ` TDS ${s.waterTds}` : ""}` : "", s.brewTemperatureMode === "iced" && s.iceGrams ? `冰塊 ${s.iceGrams} g` : ""].filter(Boolean).join("、");
}

/** 日誌裡自己的一杯（原型 v46 lib.js openCup，mine）：封面、豆子 × 配方、喝起來的話、這杯用的、分享這一杯。 */
export function BrewDetail({ brewId, justCompleted = false }: { brewId: string; justCompleted?: boolean }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const sharing = useCupSharing(brewId);
  useEffect(() => {
    const timer = setTimeout(() => {
      const result = new LocalBrewRepository().getById(brewId);
      setState(result.value ? { status: "ready", brew: result.value, notice: result.ok ? result.notice : result.message } : { status: "missing", message: result.ok ? copy.missing : result.message });
    }, 0);
    return () => clearTimeout(timer);
  }, [brewId]);

  const back = { href: "/journal", label: "回日誌" };
  if (state.status === "loading") return <main className="cm-cup"><TopBar back={back} spacer={false} /><p className="cm-cup-status" role="status">{copy.loading}</p></main>;
  if (state.status === "missing") return <main className="cm-cup"><TopBar back={back} spacer={false} /><div className="cm-cup-status"><h1>{copy.missing}</h1><p>{state.message}</p></div></main>;

  const { brew } = state, s = brew.recipeSnapshot, d = brew.recordDetails, f = brew.flavorFeedback;
  const bean = d?.bean?.name ?? s.bean?.name ?? brew.brewPlan.beanMetadata?.name ?? null;
  const words = cupTasteWords(f), said = f?.freeformNotes?.trim();
  const done = new Date(brew.completedAt ?? brew.updatedAt);
  const free = isFreeBrew(brew), { dose, water, temperature: temp } = brewNumbers(brew);
  const ratio = dose && water ? Number((water / dose).toFixed(1)) : null;
  const when = `${done.getMonth() + 1}.${String(done.getDate()).padStart(2, "0")} ${journalTimeOfDay(done)}`;
  const recipeHref = brew.sourceRecipeId.startsWith("shared-") ? `/cups/${encodeURIComponent(brew.sourceRecipeId.slice(7))}`
    : isUserRecipeId(brew.sourceRecipeId) ? `/me/recipes/${encodeURIComponent(brew.sourceRecipeId)}` : `/recipes/${encodeURIComponent(brew.sourceRecipeId)}`;
  const author = s.author ?? null;
  const g = d?.equipment?.grind ?? s.grind;
  const grind = g ? `${grindSettingGrinderName(g)} ${formatGrindSetting(g)}` : [d?.equipment?.grinder, d?.equipment?.grinderSetting].filter(Boolean).join(" ") || [s.equipment?.grinder, s.equipment?.grinderSetting].filter(Boolean).join(" ") || s.grindDescription?.value || null;
  const seconds = brew.actualTotalTimeSeconds ?? (free ? null : s.expectedTimeSeconds.value);
  const steps = free ? [] : [...s.steps].sort((a, b) => a.order - b.order);
  const pours = steps.map((step, index) => ({ id: step.id, grams: step.targetWaterGrams, start: steps.slice(0, index).reduce((sum, prev) => sum + (prev.durationSeconds ?? 0), 0) }));
  const clock = (value: number) => `${Math.floor(value / 60)}:${String(Math.round(value % 60)).padStart(2, "0")}`;
  const written = free ? d?.pouring?.pours ?? [] : [], most = Math.max(1, ...written.map(pour => pour.toGrams ?? 0));
  const own = free ? [d?.pouring?.method, d?.equipment?.grindSize && `磨${d.equipment.grindSize}`, d?.equipment?.dripper, d?.equipment?.filter && filterLabel(d.equipment.filter)].filter(Boolean).join(" · ") : "";
  const measured = [d?.actualDoseGrams != null && "粉", d?.actualWaterGrams != null && "水", d?.actualTemperatureCelsius != null && "水溫", brew.actualTotalTimeSeconds != null && "時間"].filter(Boolean);

  return <main className={`cm-cup${justCompleted ? " is-fresh" : ""}`}>
    <TopBar back={back} spacer={false}>{brew.recordStatus === "saved" && <Link href={`/journal/${encodeURIComponent(brew.id)}/edit`} className="cm-tb-btn" aria-label="編輯這杯">{TopBarIcon.edit}</Link>}</TopBar>
    {state.notice && <p className="cm-cup-notice" role="status">{state.notice}</p>}

    <div className="cm-cup-cov" aria-hidden="true"><CupPicture brewId={brew.id} beanId={brew.beanId} bean={bean ?? ""} stillClass="cm-cup-still" /></div>
    <BrewVideoPlayer brewId={brew.id} />

    <p className="cm-cup-k">{bean ? `${bean} × ${s.title}` : s.title}</p>
    <h1 className="cm-cup-qt">
      {words.length || said ? <>{!!words.length && <>喝起來<b>{words.join("、")}</b>。</>}{!!words.length && said && <br />}{said}</> : "今天就安安靜靜地喝完了。"}
    </h1>
    <p className="cm-cup-wh">{words.length > 1 ? `${words.join("、")} · ` : ""}你 · {when}</p>

    {f?.cupping && f.cupping.rounds.length > 0 && <section className="cm-cup-sec" aria-labelledby="cm-cup-cva">
      <h2 id="cm-cup-cva">分次記</h2>
      <p className="cm-cup-sub">{f.cupping.rounds.map(round => `${CUPPING_PHASES.find(item => item.key === round.phase)?.label}${round.liking !== undefined ? ` 喜歡 ${round.liking}` : ""}${round.note ? `：${round.note}` : ""}`).join("　")}</p>
      <CuppingChange rounds={Object.fromEntries(f.cupping.rounds.map(round => [round.phase, round]))} phases={f.cupping.rounds.map(round => round.phase)} />
    </section>}

    {f?.cooled && <section className="cm-cup-sec" aria-labelledby="cm-cup-cool">
      <h2 id="cm-cup-cool">涼了以後</h2>
      <p className="cm-cup-sub">{cooledLine(f.cooled)}</p>
    </section>}

    <section className="cm-cup-sec" aria-labelledby="cm-cup-used">
      <h2 id="cm-cup-used">這杯用的</h2>
      {brew.beanId
        ? <Link className="cm-cup-lk" href={`/beans/${encodeURIComponent(brew.beanId)}`}><span className="im"><BeanBag beanId={brew.beanId} name={bean ?? ""} /></span><small>豆子</small><b>{bean ?? "這包豆子"}</b><Arrow /></Link>
        : <div className="cm-cup-lk"><span className="im"><BeanBag name="" /></span><small>豆子</small><b>{bean ?? "沒有記錄豆子"}</b></div>}
      {!free && <Link className="cm-cup-lk" href={recipeHref}><span className="im tx">{ratio ? `1:${ratio}` : "—"}</span><small>配方{author ? ` · ${author}` : ""}</small><b>{s.title}</b><Arrow /></Link>}
    </section>

    <section className="cm-cup-sec" aria-labelledby="cm-cup-nums">
      <h2 id="cm-cup-nums">這杯的數字</h2>
      <dl className="cm-cup-nums">
        <div><dt>粉</dt><dd>{dose ?? "—"}{dose !== null && <i>g</i>}</dd></div>
        <div><dt>水</dt><dd>{water ?? "—"}{water !== null && <i>g</i>}</dd></div>
        <div><dt>水溫</dt><dd>{temp ?? "—"}{temp !== null && <i>°</i>}</dd></div>
        <div><dt>時間</dt><dd>{seconds === null ? "—" : clock(seconds)}</dd></div>
      </dl>
      {own && <p className="cm-cup-sub">{own}</p>}
      <p className="cm-cup-sub">{!free && measured.length ? `${measured.join("、")}是你量的，其他照配方。` : ""}{grind ? ` 研磨 ${grind}。` : ""}{brewExtras(s) ? ` ${brewExtras(s)}。` : ""}</p>
      {pours.length > 0 && <div className="cm-cup-pl">{pours.map(pour => <span key={pour.id}><span>{clock(pour.start)}</span><i style={{ ["--w" as string]: `${Math.min(100, pour.grams / s.totalWaterGrams.value * 100)}%` }} /><b>{pour.grams} g</b></span>)}</div>}
      {written.length > 0 && <div className="cm-cup-pl">{written.map((pour, index) => <span key={index}><span>{pour.startSeconds === null ? "—" : clock(pour.startSeconds)}</span><i style={{ ["--w" as string]: `${(pour.toGrams ?? 0) / most * 100}%` }} /><b>{pour.toGrams === null ? "—" : `${pour.toGrams} g`}</b></span>)}</div>}
      {free && (dose === null || water === null || temp === null) && brew.recordStatus === "saved" && <Link className="cm-cup-say" href={`/journal/${encodeURIComponent(brew.id)}/edit`}>補這杯的數字<Arrow /></Link>}
      {d?.notes && <p className="cm-cup-sub">{d.notes}</p>}
    </section>
    {brew.recordStatus === "saved" && <Link className="cm-cup-say" href={`/brew/${encodeURIComponent(brew.id)}/complete?edit=1`}>{f ? "編輯感想" : "加一句感想"}<Arrow /></Link>}
    {(sharing.note || sharing.shared) && <p className="cm-cup-cnt" role="status">{sharing.note ?? "這杯也放到「大家在沖」了。"}</p>}

    {brew.recordStatus === "saved" && !free && <><div className="cm-cup-fade" aria-hidden="true" />
      <button type="button" className="cm-cup-use" disabled={sharing.busy || !sharing.ready} onClick={() => void sharing.toggle()}>{sharing.shared ? "取消分享" : "分享這一杯"}</button></>}
  </main>;
}
