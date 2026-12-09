"use client";
import { useEffect, useRef, useState } from "react";
import { compressOriginal, cutOutBag } from "@/infrastructure/media/bag-cutout";
import { deleteBeanPhoto, getBeanPhoto, saveBeanPhoto } from "@/infrastructure/media/bean-photo-store";

type Step = { kind: "idle" } | { kind: "cutting"; preview: string } | { kind: "confirm"; preview: string; cutout: Blob | null; cutoutUrl: string | null; original: Blob };
const PREPARED_KEY = "cupmaster:cutout-ready";

/** 拍豆袋（原型 bean-photo）：拍或選照片 → 手機上去背 → 確認（重拍｜用這張｜用原圖）→ 存在這支手機。照片不上傳。 */
export function BagPhotoCapture({ beanId }: { beanId: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>({ kind: "idle" }), [hasPhoto, setHasPhoto] = useState(false), [note, setNote] = useState<string | null>(null), [firstTime, setFirstTime] = useState(false);
  useEffect(() => { let alive = true; void getBeanPhoto(beanId).then(photo => { if (alive) setHasPhoto(!!photo); }); return () => { alive = false; }; }, [beanId]);

  async function pick(file: File | undefined) {
    if (!file) return;
    setNote(null);
    const preview = URL.createObjectURL(file);
    setFirstTime(localStorage.getItem(PREPARED_KEY) !== "1");
    setStep({ kind: "cutting", preview });
    try {
      const image = await createImageBitmap(file, { imageOrientation: "from-image" });
      const [cutout, original] = await Promise.all([cutOutBag(image), compressOriginal(image)]);
      image.close();
      if (!original) throw Error("compress");
      if (cutout) localStorage.setItem(PREPARED_KEY, "1");
      setStep({ kind: "confirm", preview, cutout, cutoutUrl: cutout ? URL.createObjectURL(cutout) : null, original });
      if (!cutout) setNote("這張去背沒有成功，可以重拍，或先用原圖。");
    } catch {
      URL.revokeObjectURL(preview); setStep({ kind: "idle" }); setNote("讀不到這張照片，換一張試試。");
    }
  }
  function close() { if (step.kind !== "idle") { URL.revokeObjectURL(step.preview); if (step.kind === "confirm" && step.cutoutUrl) URL.revokeObjectURL(step.cutoutUrl); } setStep({ kind: "idle" }); }
  async function use(withCutout: boolean) {
    if (step.kind !== "confirm") return;
    const ok = await saveBeanPhoto({ beanId, cutout: withCutout ? step.cutout : null, original: step.original, updatedAt: new Date().toISOString() });
    close();
    if (ok) setHasPhoto(true); else setNote("照片沒有存成功，手機空間可能不夠。");
  }
  async function remove() { if (await deleteBeanPhoto(beanId)) setHasPhoto(false); }

  return <div className="cm-bagcap">
    <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={event => { void pick(event.target.files?.[0]); event.target.value = ""; }} />
    <div className="cm-bagcap-row">
      <button type="button" onClick={() => input.current?.click()}>{hasPhoto ? "重拍豆袋" : "拍豆袋"}</button>
      {hasPhoto && <button type="button" className="quiet" onClick={() => void remove()}>拿掉照片</button>}
    </div>
    {note && step.kind === "idle" && <p className="cm-bagcap-note" role="status">{note}</p>}
    {step.kind !== "idle" && <div className="cm-bagcap-sheet" role="dialog" aria-modal="true" aria-label="豆袋照片">
      {step.kind === "cutting" ? <>
        <div className="cm-bagcap-stage is-cutting">
          {/* eslint-disable-next-line @next/next/no-img-element -- 本機預覽 */}
          <img src={step.preview} alt="" /><i className="scan" aria-hidden="true" />
        </div>
        <p className="cm-bagcap-msg" role="status">{firstTime ? "第一次要準備一下，正在去背…" : "正在去背…"}</p>
      </> : <>
        <div className="cm-bagcap-stage">
          {/* eslint-disable-next-line @next/next/no-img-element -- 本機預覽 */}
          <img className={step.cutoutUrl ? "cut" : undefined} src={step.cutoutUrl ?? step.preview} alt="豆袋" />
        </div>
        {note && <p className="cm-bagcap-msg" role="status">{note}</p>}
        <div className="cm-bagcap-act">
          <button type="button" className="quiet" onClick={() => { close(); input.current?.click(); }}>重拍</button>
          <button type="button" onClick={() => void use(!!step.cutout)}>用這張</button>
        </div>
        {step.cutout && <button type="button" className="cm-bagcap-raw" onClick={() => void use(false)}>邊緣不對？用原圖</button>}
      </>}
    </div>}
  </div>;
}
