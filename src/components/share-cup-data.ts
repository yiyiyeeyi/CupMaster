import type { Brew } from "@/domain";
import { formatGrindSetting, grindSettingGrinderName } from "@/domain/grinders";
import { brewNumbers, isFreeBrew } from "@/domain/free-brew";
import type { ShareCupData } from "./share-cards";

/** 這杯要放上分享卡的數字：有量到的用量到的，沒有就用這杯當時的配方；研磨、時間沒有就不寫。 */
export function shareCupData(brew: Brew, feel: string, origin: string, photo?: string | null): ShareCupData {
  const s = brew.recipeSnapshot, d = brew.recordDetails;
  const g = d?.equipment?.grind ?? s.grind;
  const grind = g ? `${grindSettingGrinderName(g)} ${formatGrindSetting(g)}` : [d?.equipment?.grinder, d?.equipment?.grinderSetting].filter(Boolean).join(" ") || [s.equipment?.grinder, s.equipment?.grinderSetting].filter(Boolean).join(" ") || null;
  const free = isFreeBrew(brew), numbers = brewNumbers(brew);
  const steps = free ? [] : [...s.steps].sort((a, b) => a.order - b.order);
  const path = free ? "/" : brew.sourceRecipeId.startsWith("shared-") ? `/cups/${encodeURIComponent(brew.sourceRecipeId.slice(7))}` : `/recipes/${encodeURIComponent(brew.sourceRecipeId)}`;
  return {
    title: s.title,
    bean: d?.bean?.name ?? s.bean?.name ?? brew.brewPlan.beanMetadata?.name ?? null,
    beanId: brew.beanId ?? null,
    feel,
    completedAt: new Date(brew.completedAt ?? brew.updatedAt),
    dose: numbers.dose ?? 0,
    water: numbers.water ?? 0,
    temp: numbers.temperature,
    grind,
    seconds: brew.actualTotalTimeSeconds ?? null,
    pours: steps.filter(step => step.targetWaterGrams > 0).map(step => ({ grams: step.targetWaterGrams, start: steps.slice(0, steps.indexOf(step)).reduce((sum, prev) => sum + (prev.durationSeconds ?? 0), 0) })),
    // 這杯有鏡頭取的照片就用它；沒有時先用準備頁那張沖煮照當底。
    photo: photo ?? "/images/prepare-cover.jpg",
    url: `${origin}${path}`,
  };
}
