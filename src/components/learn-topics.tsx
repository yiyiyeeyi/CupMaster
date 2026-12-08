/** 學手沖的六篇（原型 v46）。圖示是線條，跟著文字顏色。 */
export const LEARN_TOPICS = [
  { key: "first", title: "第一次手沖", hint: "五個步驟" },
  { key: "grind", title: "磨多細", hint: "粗細怎麼影響味道" },
  { key: "temp", title: "水溫", hint: "熱一點冷一點" },
  { key: "ratio", title: "粉水比", hint: "1:15 是什麼" },
  { key: "drip", title: "濾杯差在哪", hint: "流速快慢" },
  { key: "taste", title: "喝不出來？", hint: "怎麼形容一杯" },
] as const;
export type LearnKey = (typeof LEARN_TOPICS)[number]["key"];

const PATHS: Record<LearnKey, string> = {
  first: "M5 7h14l-5 8h-4zM9.5 18h5M8 21h8",
  grind: "M7 9h12l-1.6 12H8.6zM9 9V6.5h8V9M13 3.6v2.9M13 3.6h4.4",
  temp: "M11 15.6V5.4a2 2 0 0 1 4 0v10.2a4 4 0 1 1-4 0zM13 12v6",
  ratio: "M4 18h18M8 18V12M13 18V8M18 18v-4",
  drip: "M4.4 6h17.2l-6.2 9.4h-4.8zM10.4 19h5.2M8 22h10",
  taste: "M6 10h11v5a5.5 5.5 0 0 1-11 0zM17 11.4h1.4a2.4 2.4 0 0 1 0 4.8H17M9.4 7.4c0-1.4 1.4-1.4 1.4-2.8M13 7.4c0-1.4 1.4-1.4 1.4-2.8",
};
export function LearnIcon({ name }: { name: LearnKey }) {
  return <svg className="cm-learn-ic" viewBox={name === "first" ? "0 0 24 24" : "0 0 26 26"} aria-hidden="true"><path d={PATHS[name]} /></svg>;
}
