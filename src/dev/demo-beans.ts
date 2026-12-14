"use client";
import { LocalBeanRepository } from "@/repositories/local-bean-repository";
import { saveBeanPhoto } from "@/infrastructure/media/bean-photo-store";
import { saveBrewPhoto } from "@/infrastructure/media/brew-photo-store";

/**
 * 示範用的豆櫃（跟原型 v46 lib.js BEANS 一樣的五包）：三包有拍豆袋照片、兩包沒拍。
 * 照片是同一張去背豆袋樣本，照原型用濾鏡換顏色，用來模擬使用者真的拍了自己的豆袋會長怎樣。只在 /dev/demo 用。
 */
const BEANS = [
  { id: "demo-bean-guji", name: "衣索比亞 古吉", roaster: "山頂咖啡", roastLevel: "淺焙", process: "水洗", day: 9, photo: "sepia(.35) saturate(1.6) hue-rotate(-14deg) brightness(.86)" },
  { id: "demo-bean-redhoney", name: "哥倫比亞 紅蜜", roaster: "自家烘焙", roastLevel: "中焙", process: "蜜處理", day: 6, photo: "none" },
  { id: "demo-bean-kenya", name: "肯亞 AA 卡圖", roaster: "Simple Kaffa", roastLevel: "中淺", process: "水洗", day: 14, photo: null },
  { id: "demo-bean-geisha", name: "巴拿馬 藝伎", roaster: "鳥巢咖啡", roastLevel: "淺焙", process: "日曬", day: 11, photo: "hue-rotate(60deg) saturate(.5) brightness(.62)" },
  { id: "demo-bean-antigua", name: "瓜地馬拉 安提瓜", roaster: "小巷烘豆", roastLevel: "中焙", process: "水洗", day: 20, photo: null },
] as const;

async function tinted(source: ImageBitmap, filter: string): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = source.width; canvas.height = source.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.filter = filter;
  ctx.drawImage(source, 0, 0);
  return new Promise(resolve => canvas.toBlob(resolve, "image/png"));
}

/** 放進五包示範豆子；重複按也安全（同樣的 id 會覆蓋）。回傳放了幾包。 */
export async function seedDemoBeans(now = new Date()): Promise<number> {
  const repo = new LocalBeanRepository();
  const response = await fetch("/images/demo/bag-sample.webp");
  const bitmap = response.ok ? await createImageBitmap(await response.blob()) : null;
  let count = 0;
  for (const bean of BEANS) {
    const roast = new Date(now.getTime() - bean.day * 86400000).toISOString().slice(0, 10);
    const saved = repo.save({ name: bean.name, roaster: bean.roaster, roastLevel: bean.roastLevel, process: bean.process, roastDate: roast }, bean.id);
    if (!saved.ok) continue;
    count += 1;
    if (bitmap && bean.photo) {
      const blob = await tinted(bitmap, bean.photo);
      if (blob) await saveBeanPhoto({ beanId: bean.id, cutout: blob, original: blob, updatedAt: new Date().toISOString() });
    }
  }
  return count;
}

/** 示範杯的照片（原型日誌用的四張俯拍）：模擬沖煮時鏡頭留下的那一張。 */
const CUP_PHOTOS = [["demo-brew-a-awaiting", "j1"], ["demo-brew-b-complete", "j2"], ["demo-brew-g-accepted", "j3"], ["demo-brew-h-overridden", "j4"]] as const;
export async function seedDemoCupPhotos(): Promise<number> {
  let count = 0;
  for (const [brewId, file] of CUP_PHOTOS) {
    const response = await fetch(`/images/demo/${file}.jpg`);
    if (!response.ok) continue;
    if (await saveBrewPhoto({ brewId, image: await response.blob(), takenAt: new Date().toISOString() })) count += 1;
  }
  return count;
}
