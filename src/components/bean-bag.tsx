"use client";
import { useEffect, useState } from "react";
import { BEAN_PHOTO_EVENT, getBeanPhoto } from "@/infrastructure/media/bean-photo-store";
import { bagToneFor, PaperBag } from "./paper-bag";

/** 豆袋：有拍照就用去背的照片（沒去背成功就用原圖），沒拍才用畫的紙袋。 */
export function BeanBag({ beanId, name, className }: { beanId?: string | null; name: string; className?: string }) {
  const [url, setUrl] = useState<{ src: string; cutout: boolean } | null>(null);
  useEffect(() => {
    if (!beanId) return;
    let alive = true, current: string | null = null;
    const load = () => void getBeanPhoto(beanId).then(photo => {
      if (!alive) return;
      if (current) URL.revokeObjectURL(current);
      current = photo ? URL.createObjectURL(photo.cutout ?? photo.original) : null;
      setUrl(current && photo ? { src: current, cutout: !!photo.cutout } : null);
    });
    const onChange = (event: Event) => { if (event instanceof CustomEvent && event.detail === beanId) load(); };
    load();
    window.addEventListener(BEAN_PHOTO_EVENT, onChange);
    return () => { alive = false; window.removeEventListener(BEAN_PHOTO_EVENT, onChange); if (current) URL.revokeObjectURL(current); };
  }, [beanId]);
  if (!url) return <PaperBag name={name} className={className} tone={bagToneFor(beanId)} />;
  // eslint-disable-next-line @next/next/no-img-element -- 手機本機的 blob 圖，不經 next/image。
  return <span className={`cm-bag cm-bag-photo${url.cutout ? "" : " is-raw"}${className ? ` ${className}` : ""}`}><img src={url.src} alt={name} /></span>;
}
