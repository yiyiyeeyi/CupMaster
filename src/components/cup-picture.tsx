"use client";
import { useEffect, useState } from "react";
import { BREW_PHOTO_EVENT, getBrewPhoto } from "@/infrastructure/media/brew-photo-store";
import { BeanBag } from "./bean-bag";
import "./cup-picture.css";

/** 這杯的照片（沖煮時鏡頭取的），沒有就是 null。 */
export function useBrewPhoto(brewId: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!brewId) return;
    let alive = true, current: string | null = null;
    const load = () => void getBrewPhoto(brewId).then(photo => {
      if (!alive) return;
      if (current) URL.revokeObjectURL(current);
      current = photo ? URL.createObjectURL(photo.image) : null;
      setUrl(current);
    });
    const onChange = (event: Event) => { if (event instanceof CustomEvent && event.detail === brewId) load(); };
    load();
    window.addEventListener(BREW_PHOTO_EVENT, onChange);
    return () => { alive = false; window.removeEventListener(BREW_PHOTO_EVENT, onChange); if (current) URL.revokeObjectURL(current); };
  }, [brewId]);
  return url;
}

/** 杯的圖（原型 v46 lib.js cupThumb）：有照片＝照片＋角落小豆袋；沒照片＝豆袋靜物（真的或剪紙）。 */
export function CupPicture({ brewId, beanId, bean, stillClass }: { brewId: string; beanId?: string | null; bean: string; stillClass?: string }) {
  const photo = useBrewPhoto(brewId);
  if (!photo) return <BeanBag beanId={beanId} name={bean} className={stillClass} />;
  // eslint-disable-next-line @next/next/no-img-element -- 手機本機的 blob 圖，不經 next/image。
  return <><img className="cm-cup-photo" src={photo} alt="" /><BeanBag beanId={beanId} name={bean} className="cm-cup-mini" /></>;
}
