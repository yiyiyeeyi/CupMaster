import type { FreeBrewNotes } from "./free-brew-notes";

const DIGIT: Record<string, number> = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const UNIT: Record<string, number> = { 十: 10, 百: 100, 千: 1000 };
const SIMPLIFIED: Record<string, string> = { 细: "細", 两: "兩", 点: "點", 温: "溫", 亚: "亞", 伦: "倫", 马: "馬", 冲: "沖", 间: "間", 聪: "聰" };
const NUMBER = "(\\d+(?:\\.\\d+)?|[零〇一二兩三四五六七八九十百千]+(?:點[零〇一二兩三四五六七八九]+)?半?)";

/** 「九十二」「三百二」「十五點五」「300」→ 數字；看不懂就是 null。 */
export function spokenNumber(text: string): number | null {
  if (/^\d+(\.\d+)?$/.test(text)) return Number(text);
  const half = text.endsWith("半"), [whole, decimals] = (half ? text.slice(0, -1) : text).split("點");
  if (!whole) return null;
  let total = 0, digit: number | null = null, lastUnit = 1, zero = false;
  for (const char of whole) {
    if (char in UNIT) { total += (digit ?? 1) * UNIT[char]; lastUnit = UNIT[char]; digit = null; zero = false; continue; }
    if (!(char in DIGIT)) return null;
    if (digit !== null && digit !== 0) return null;
    digit = DIGIT[char]; if (digit === 0) zero = true;
  }
  // 「三百二」是 320，「三百零二」是 302
  if (digit !== null) total += lastUnit >= 100 && !zero ? digit * (lastUnit / 10) : digit;
  if (decimals) { const tail = [...decimals].map(char => DIGIT[char]); if (tail.some(value => value === undefined)) return null; total += Number(`0.${tail.join("")}`); }
  return half ? total + .5 : total;
}

const ORIGINS = ["衣索比亞", "哥倫比亞", "肯亞", "瓜地馬拉", "巴西", "巴拿馬", "哥斯大黎加", "宏都拉斯", "薩爾瓦多", "尼加拉瓜", "盧安達", "蒲隆地", "印尼", "葉門", "秘魯", "墨西哥", "阿里山"];
const within = (value: number | null, min: number, max: number) => value !== null && value >= min && value <= max ? value : null;

/** 用說的：「衣索比亞，二十克，九十二度，三段式」→ 同一句話的那些格子。只回聽得懂的，聽不懂的不猜。 */
export function parseSpokenBrew(said: string, beans: readonly { id: string; name: string }[]): Partial<FreeBrewNotes> {
  let text = [...said].map(char => SIMPLIFIED[char] ?? char).join("").replace(/[，。、,\s]+/g, " ").trim();
  const found: Partial<FreeBrewNotes> = {};
  const take = (pattern: RegExp) => { const match = pattern.exec(text); if (match) text = text.replace(match[0], " "); return match; };

  const bean = beans.map(item => {
    const words = item.name.split(/\s+/).filter(word => word.length >= 2);
    return { item, score: text.includes(item.name) ? 100 : words.filter(word => text.toLowerCase().includes(word.toLowerCase())).length };
  }).filter(entry => entry.score > 0).sort((a, b) => b.score - a.score)[0]?.item;
  if (bean) found.bean = { id: bean.id, name: bean.name };
  else { const origin = ORIGINS.find(name => text.includes(name)); if (origin) found.bean = { id: null, name: origin }; }

  const setting = take(new RegExp(`(?:([A-Za-z][A-Za-z0-9-]*) ?)?${NUMBER} ?格`));
  if (setting) { const clicks = spokenNumber(setting[2]); if (clicks !== null) found.grinderSetting = `${setting[1] ? `${setting[1]} ` : ""}${clicks} 格`; }

  if (/四六|4[:：/比]?6 ?法/.test(text)) { found.method = "四六法"; text = text.replace(/四六法?|4[:：/比]?6 ?法/, " "); }
  else if (/一次(倒|沖|注)|一刀流/.test(text)) found.method = "一次倒完";
  else if (/中[間心].{0,3}(倒|注|沖)|慢慢倒/.test(text)) found.method = "中間慢慢倒";
  else {
    const parts = take(new RegExp(`(?<!第) ?${NUMBER} ?段式?`)), count = parts && spokenNumber(parts[1]);
    if (count && Number.isInteger(count) && count <= 9) found.method = `${["", "一", "兩", "三", "四", "五", "六", "七", "八", "九"][count]}段式`;
  }

  const temperature = take(new RegExp(`${NUMBER} ?(?:度|°)C?`)), degrees = temperature && within(spokenNumber(temperature[1]), 20, 110);
  if (degrees) found.temperature = degrees;

  // 「二十克」「三百克」：一杯的粉不會超過 60 克，水不會少於 80 克；中間的分不出來就不填
  const weights = new RegExp(`${NUMBER} ?(?:公克|克|g|cc|毫升|ml)`, "i");
  for (let match = take(weights); match; match = take(weights)) {
    const value = spokenNumber(match[1]);
    if (value === null) continue;
    if (value > 0 && value <= 60) found.dose ??= value; else if (value >= 80 && value <= 2000) found.water ??= value;
  }
  // 沒說單位：「水三百」「粉二十」
  const water = take(new RegExp(`水(?:量|是|用)? ?${NUMBER}`)) ?? take(new RegExp(`${NUMBER} ?的?水`)), dose = take(new RegExp(`粉(?:量|是|用)? ?${NUMBER}`)) ?? take(new RegExp(`${NUMBER} ?的?(?:咖啡)?粉`));
  const waterValue = water && within(spokenNumber(water[1]), 80, 2000), doseValue = dose && within(spokenNumber(dose[1]), 1, 60);
  if (waterValue) found.water ??= waterValue;
  if (doseValue) found.dose ??= doseValue;

  const size = /中細|中粗/.exec(text)?.[0] ?? /(?:磨|研磨)(?:得|成|度)? ?(細|粗|中)/.exec(text)?.[1] ?? /(細|粗|中)(?:研磨|磨|度)/.exec(text)?.[1];
  if (size) found.grindSize = size;
  const dripper = /v ?60/i.test(text) ? "V60" : /origami|折紙/i.test(text) ? "Origami" : /kalita|蛋糕濾杯/i.test(text) ? "Kalita" : /聰明(濾)?杯/.test(text) ? "聰明杯" : null;
  if (dripper) found.dripper = dripper;
  return found;
}
