import type { BeanRecord } from "./beans";
import type { Brew, BrewRecipeSnapshot } from "./types";
import { compareGrindSettings, formatGrindSetting, grinderDefinition, type GrindSetting } from "./grinders";
import { cupHeadline } from "./quick-tasting";
import { brewNumbers, isFreeBrew } from "./free-brew";
import { cupTasteWords } from "./cup-tasting";

/** 一杯的日期，原型的寫法：11.22 */
export function cupDay(at: string): string {
  const date = new Date(at);
  return `${date.getMonth() + 1}.${String(date.getDate()).padStart(2, "0")}`;
}

const cupAt = (brew: Brew) => brew.completedAt ?? brew.updatedAt;
const ratioOf = (snapshot: BrewRecipeSnapshot) => {
  const dose = snapshot.doseGrams.value, water = snapshot.totalWaterGrams.value;
  return dose > 0 ? Math.round((water / dose) * 10) / 10 : null;
};
const ratioText = (ratio: number) => `1:${Number.isInteger(ratio) ? ratio : ratio.toFixed(1)}`;

/** 最喜歡的一杯：星最多的那杯；一樣多就取比較近的。沒有人打星就沒有。 */
export function favouriteCup(brews: readonly Brew[]): Brew | null {
  let best: Brew | null = null;
  for (const brew of brews) {
    const stars = brew.flavorFeedback?.stars;
    if (brew.executionStatus !== "completed" || stars === undefined) continue;
    const current = best?.flavorFeedback?.stars;
    if (!best || current === undefined || stars > current || (stars === current && cupAt(brew) > cupAt(best))) best = brew;
  }
  return best;
}

/** 這杯跟上一杯差在哪：只說一件最先看得到的差別。 */
export function cupChange(previous: Brew | null, brew: Brew): string {
  if (!previous) return "第一杯";
  if (isFreeBrew(brew)) return "自己沖";
  if (isFreeBrew(previous)) return `換成 ${brew.recipeSnapshot.title}`;
  const a = previous.recipeSnapshot, b = brew.recipeSnapshot;
  const dt = b.temperatureCelsius.value - a.temperatureCelsius.value;
  if (dt !== 0) return `水溫 ${dt > 0 ? "+" : "−"}${Math.abs(dt)}°C`;
  const ra = ratioOf(a), rb = ratioOf(b);
  if (ra !== null && rb !== null && ra !== rb) return `粉水比 ${ratioText(rb)}`;
  if (a.grind && b.grind) {
    const order = compareGrindSettings(b.grind, a.grind);
    if (order !== null && order !== 0) return order < 0 ? "磨細一點" : "磨粗一點";
  }
  if (a.title !== b.title) return `換成 ${b.title}`;
  if (a.dripper.value !== b.dripper.value) return `換成 ${b.dripper.value}`;
  return "照上一杯";
}

function trailFeeling(brew: Brew): string {
  const said = brew.flavorFeedback?.freeformNotes?.trim().split("\n")[0]?.trim().replace(/[。.]$/, "");
  if (said) return said.length > 24 ? `${said.slice(0, 24)}…` : said;
  return cupHeadline(undefined, cupTasteWords(brew.flavorFeedback));
}
export interface TrailCup { brew: Brew; day: string; change: string; feeling: string; params: string; favourite: boolean; }

/** 同一包豆子的幾杯，照時間排，每杯只寫差在哪、喝起來怎樣。 */
export function cupTrail(brews: readonly Brew[]): TrailCup[] {
  const ordered = brews.filter(brew => brew.executionStatus === "completed").sort((x, y) => cupAt(x).localeCompare(cupAt(y)));
  const favourite = favouriteCup(ordered);
  return ordered.map((brew, index) => {
    const s = brew.recipeSnapshot, n = brewNumbers(brew), free = isFreeBrew(brew);
    const ratio = !free ? ratioOf(s) : n.dose && n.water ? Math.round((n.water / n.dose) * 10) / 10 : null;
    const params = [free ? (n.temperature === null ? null : `${n.temperature}°C`) : `${s.temperatureCelsius.value}°C`, ratio === null ? null : ratioText(ratio), s.grind ? formatGrindSetting(s.grind) : null].filter(Boolean).join(" · ");
    return { brew, day: cupDay(cupAt(brew)), change: cupChange(ordered[index - 1] ?? null, brew), feeling: trailFeeling(brew), params, favourite: brew === favourite };
  });
}

export interface BeanStarter {
  kind: "favourite" | "bean";
  temperature: number;
  ratio: number | null;
  grind?: GrindSetting;
  /** 照最喜歡的那杯時，那杯的 id。 */
  sourceBrewId?: string;
  message: string;
  reason: string;
}

const ROAST_TEMPERATURE: ReadonlyArray<[RegExp, number, string]> = [
  [/極淺|淺焙|light/i, 93, "淺焙"], [/中淺/, 92, "中淺焙"], [/中深/, 88, "中深焙"], [/深焙|dark/i, 87, "深焙"], [/中焙|medium/i, 90, "中焙"],
];

/** 海拔欄位是自由文字（2,100 m、1900–2100）：取最高的那個數字。 */
export function altitudeMeters(text: string | undefined): number | null {
  const values = (text ?? "").replace(/(\d),(\d{3})/g, "$1$2").match(/\d{3,4}/g)?.map(Number).filter(value => value >= 300 && value <= 3000) ?? [];
  return values.length ? Math.max(...values) : null;
}

/** 單一刻度的磨豆機才往細或粗移一格；其他格式只在原因裡說。 */
function stepGrind(grind: GrindSetting | undefined, direction: -1 | 1): GrindSetting | undefined {
  if (!grind || grind.format !== "single") return undefined;
  const part = grinderDefinition(grind.grinderId).parts[0], value = grind.value + direction;
  if (part && (value < part.min || (part.max !== undefined && value > part.max))) return undefined;
  return value < 0 ? undefined : { ...grind, value };
}

/**
 * 拿到一包豆子時的起手配方（規則，不用 AI）。
 * 沖過而且有打星：直接用最喜歡的那杯。沒有：照烘焙度、處理法、海拔、烘焙天數。
 * 什麼都看不出來就不給（回傳 null），不硬猜。
 */
export function beanStarter(bean: Pick<BeanRecord, "roastLevel" | "process" | "altitude">, brews: readonly Brew[], current: BrewRecipeSnapshot, roastDays: number | null): BeanStarter | null {
  // 自己沖的沒有配方可以套
  const favourite = favouriteCup(brews.filter(brew => !isFreeBrew(brew)));
  if (favourite) {
    const s = favourite.recipeSnapshot, ratio = ratioOf(s), day = cupDay(cupAt(favourite));
    const said = favourite.flavorFeedback?.freeformNotes?.trim();
    return {
      kind: "favourite", temperature: s.temperatureCelsius.value, ratio, sourceBrewId: favourite.id,
      ...(s.grind && current.grind && s.grind.grinderId === current.grind.grinderId && { grind: s.grind }),
      message: `照你 ${day} 最喜歡的那杯：${s.temperatureCelsius.value}°C${ratio === null ? "" : ` · ${ratioText(ratio)}`}。`,
      reason: said ? `那杯你寫：「${cupHeadline(said, [])}」。` : `那杯你給了 ${favourite.flavorFeedback?.stars} 顆星。`,
    };
  }
  const roast = ROAST_TEMPERATURE.find(([pattern]) => pattern.test(bean.roastLevel ?? ""));
  if (!roast) return null;
  const [, base, roastName] = roast, process = bean.process ?? "", altitude = altitudeMeters(bean.altitude);
  let temperature = base, direction: -1 | 0 | 1 = 0;
  const reasons = [base >= 92 ? `${roastName}的香氣需要高一點的水溫` : `${roastName}溫度低一點，苦味比較不會出來`];
  if (/日曬|蜜|natural|honey|厭氧|anaerobic/i.test(process)) { temperature -= 1; reasons.push(`${process}甜感本來就重，再降 1 度比較乾淨`); }
  if (altitude !== null && altitude >= 2000 && base >= 92) { direction = -1; reasons.push(`海拔 ${altitude.toLocaleString("en-US")} m 的豆子較硬，磨細一點多萃取`); }
  else if (base <= 90) direction = 1;
  const grind = direction ? stepGrind(current.grind, direction) : undefined;
  const ratio = ratioOf(current);
  return {
    kind: "bean", temperature, ratio, ...(grind && { grind }),
    message: `依這包豆子：水溫 ${temperature}°C${grind ? `，磨${direction < 0 ? "細" : "粗"}一格` : ""}。`,
    reason: reasons.join("；") + "。" + (roastDays !== null && roastDays < 7 ? `烘焙後 ${roastDays} 天，悶蒸多留 10 秒。` : ""),
  };
}
