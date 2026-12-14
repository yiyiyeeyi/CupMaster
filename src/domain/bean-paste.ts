/** 從貼上的一段文字（店家頁面、豆袋背面、訊息）拆出豆子欄位。純本機規則，不用 AI；拆不到的就留空，不猜。 */
export type BeanPasteFields = Partial<Record<"name" | "roaster" | "origin" | "process" | "roastLevel" | "variety" | "farm" | "roastDate" | "cropYear" | "altitude" | "agtron" | "flavors", string>>;

const RULES: [keyof BeanPasteFields, RegExp][] = [
  ["roaster", /^(?:烘焙商|烘豆商|烘豆師|烘焙者|roaster|roasted by)\s*[:：]?\s*(.+)$/i],
  ["origin", /^(?:產區|產地|國家|地區|origin|country|region)\s*[:：]?\s*(.+)$/i],
  ["process", /^(?:處理法|處理方式|處理|process(?:ing)?)\s*[:：]?\s*(.+)$/i],
  ["roastLevel", /^(?:烘焙度|焙度|烘焙程度|roast(?: level)?)\s*[:：]\s*(.+)$/i],
  ["variety", /^(?:品種|豆種|variet(?:y|al|ies))\s*[:：]?\s*(.+)$/i],
  ["farm", /^(?:莊園|農場|處理廠|生產者|farm|estate|producer|washing station)\s*[:：]?\s*(.+)$/i],
  ["roastDate", /^(?:烘焙日期?|烘豆日期?|roast(?:ed)? (?:date|on))\s*[:：]?\s*(.+)$/i],
  ["cropYear", /^(?:產季|收成|harvest|crop(?: year)?)\s*[:：]?\s*(.+)$/i],
  ["altitude", /^(?:海拔|高度|altitude|elevation)\s*[:：]?\s*(.+)$/i],
  ["agtron", /^(?:色值|agtron)\s*[:：]?\s*(.+)$/i],
  ["flavors", /^(?:風味|風味描述|杯測|味道|flavou?r(?: notes)?|tasting notes|notes|cup notes)\s*[:：]?\s*(.+)$/i],
];
const COUNTRIES = ["衣索比亞", "肯亞", "哥倫比亞", "瓜地馬拉", "巴拿馬", "哥斯大黎加", "薩爾瓦多", "宏都拉斯", "尼加拉瓜", "祕魯", "秘魯", "玻利維亞", "巴西", "盧安達", "蒲隆地", "烏干達", "坦尚尼亞", "葉門", "印尼", "越南", "台灣", "雲南", "墨西哥", "Ethiopia", "Kenya", "Colombia", "Guatemala", "Panama", "Costa Rica", "El Salvador", "Honduras", "Peru", "Bolivia", "Brazil", "Rwanda", "Burundi", "Yemen", "Indonesia"];

/** 2026/12/05、2026.12.5、2026-12-05、2026年12月5日 → 2026-12-05（日期欄要的格式）；看不懂就不填。 */
function isoDate(text: string): string | undefined {
  const m = text.match(/(20\d{2})\s*[./\-年]\s*(\d{1,2})\s*[./\-月]\s*(\d{1,2})/);
  if (!m) return undefined;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return undefined;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function parseBeanText(text: string): BeanPasteFields {
  const out: BeanPasteFields = {};
  const lines = text.split(/\r?\n|｜|\|/).map(line => line.replace(/^[\s•·\-–—*]+/, "").trim()).filter(Boolean);
  const free: string[] = [];
  for (const line of lines) {
    const rule = RULES.find(([key, re]) => !out[key] && re.test(line));
    if (!rule) { free.push(line); continue; }
    const value = line.match(rule[1])![1].trim();
    if (rule[0] === "roastDate") { const date = isoDate(value); if (date) out.roastDate = date; continue; }
    if (rule[0] === "agtron") { const n = value.match(/\d+(?:\.\d+)?/); if (n) out.agtron = n[0]; continue; }
    if (rule[0] === "flavors") { out.flavors = value.split(/[,，、/;；]|\s{2,}/).map(v => v.trim()).filter(Boolean).join(", "); continue; }
    out[rule[0]] = value;
  }
  if (free[0]) out.name = free[0];
  if (!out.origin) { const hit = COUNTRIES.find(c => text.includes(c)); if (hit) out.origin = hit; }
  if (!out.roastDate) { const date = isoDate(text); if (date) out.roastDate = date; }
  return out;
}
