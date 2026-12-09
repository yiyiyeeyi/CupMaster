import type { FlavorFeedback, FlavorNote, TasteTag } from "./types";

/** 沖完「喝一口」的感覺詞。每個詞對到既有的風味欄位，不另存自由詞。 */
export const QUICK_TASTE_WORDS = [
  { word: "水蜜桃", note: "stone_fruit" },
  { word: "甜", tag: "sweet" },
  { word: "花香", note: "floral" },
  { word: "明亮", tag: "bright" },
  { word: "乾淨", tag: "clean" },
  { word: "順口", tag: "smooth" },
  { word: "可可", note: "chocolate" },
  { word: "有點酸", tag: "sour" },
  { word: "有點苦", tag: "bitter" },
] as const satisfies readonly ({ word: string; note: FlavorNote } | { word: string; tag: TasteTag })[];

export type QuickTasteWord = (typeof QUICK_TASTE_WORDS)[number]["word"];
export const QUICK_TASTE_TEXT_MAX = 500;

export function quickTastingFields(words: readonly string[]): { flavorNotes: FlavorNote[]; tasteTags: TasteTag[] } {
  const flavorNotes: FlavorNote[] = [], tasteTags: TasteTag[] = [];
  for (const entry of QUICK_TASTE_WORDS) {
    if (!words.includes(entry.word)) continue;
    if ("note" in entry) flavorNotes.push(entry.note); else tasteTags.push(entry.tag);
  }
  return { flavorNotes, tasteTags };
}

/** 從已存的回饋找回選過的詞（重新打開時用）。 */
export function quickTasteWordsFrom(feedback: Pick<FlavorFeedback, "flavorNotes" | "tasteTags"> | null | undefined): QuickTasteWord[] {
  if (!feedback) return [];
  return QUICK_TASTE_WORDS.filter(entry => "note" in entry ? feedback.flavorNotes.includes(entry.note) : (feedback.tasteTags ?? []).includes(entry.tag)).map(entry => entry.word);
}

/** 這杯的一句標題：先用說的那句，沒有就用詞，都沒有就安靜地喝完。 */
export function cupHeadline(text: string | undefined, words: readonly string[]): string {
  const said = text?.trim().split(/[，,。.!！?？\n]/)[0]?.trim();
  if (said) return said.length > 18 ? `${said.slice(0, 18)}…` : said;
  if (words.length) return `${words.slice(0, 2).join("、")}的一杯。`;
  return "今天就安安靜靜地喝完了。";
}

export interface QuickNextTry { title: string; detail: string }

/** 下一杯只動一個變數；只根據使用者自己說的味道，不推測萃取。 */
export function quickNextTry(words: readonly string[]): QuickNextTry {
  const sour = words.includes("有點酸"), bitter = words.includes("有點苦");
  if (sour && bitter) return { title: "下次只改一件事", detail: "又酸又苦常是不均勻。先把注水放慢、繞圈小一點，其他照舊。" };
  if (sour) return { title: "下次磨細一格", detail: "有點酸，可以先只把研磨調細一格，其他照舊。" };
  if (bitter) return { title: "下次磨粗一格", detail: "有點苦，可以先只把研磨調粗一格，其他照舊。" };
  return { title: "照這樣再沖一次", detail: "這杯剛好，參數不用動。" };
}

/** 從存好的回饋算下一杯：一句話、慢慢品都看同一組標籤（酸、苦、澀）。 */
export function nextTryFromFeedback(feedback: Pick<FlavorFeedback, "tasteTags" | "cooled"> | null | undefined): QuickNextTry {
  // 涼了以後變酸／變苦，比熱的時候的感覺更能說明萃取（原型 end.html）。
  if (feedback?.cooled?.change === "sourer") return { title: "磨細一格就好", detail: "涼了變酸，研磨調細一格，其他不用動。" };
  if (feedback?.cooled?.change === "bitterer") return { title: "磨粗一格就好", detail: "涼了變苦，研磨調粗一格，其他不用動。" };
  const tags = feedback?.tasteTags ?? [];
  return quickNextTry([...(tags.includes("sour") ? ["有點酸"] : []), ...(tags.includes("bitter") || tags.includes("astringent") ? ["有點苦"] : [])]);
}
