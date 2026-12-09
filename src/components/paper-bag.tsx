import { useId } from "react";
import "./paper-bag.css";

export type BagTone = "white" | "kraft" | "rust" | "sage" | "bean";
const TONES: BagTone[] = ["kraft", "rust", "sage", "kraft", "white", "bean"];

/** 同一包豆子永遠同一個顏色（用 id 算），豆櫃看起來才像原型那排牛皮、橘、綠的袋子。 */
export function bagToneFor(seed: string | null | undefined): BagTone {
  if (!seed) return "white";
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  return TONES[hash % TONES.length];
}

/** 沒拍照的豆袋：畫的袋子＋白標籤上手寫豆名。外觀（角度、陰影、大小）由 className 決定。 */
export function PaperBag({ name, className, tone = "white" }: { name: string; className?: string; tone?: BagTone }) {
  const shade = useId();
  return <span className={className ? `cm-bag ${className}` : "cm-bag"} data-tone={tone}>
    <svg viewBox="0 0 100 130" aria-hidden="true">
      <defs><linearGradient id={shade} x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor="#000" stopOpacity=".14" /><stop offset=".22" stopColor="#fff" stopOpacity=".1" /><stop offset=".6" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".18" /></linearGradient></defs>
      <path d="M7.5 15 L12.5 5 L50 3.5 L87.5 5 L92.5 15 L95 122.5 L75 126 L50 124 L25 126.5 L5 123.5 Z" className="bag" />
      <path d="M12.5 5 L50 3.5 L87.5 5 L92.5 15 L7.5 15 Z" className="lip" />
      {tone !== "white" && <><path d="M7.5 15 L92.5 15 L95 122.5 L75 126 L50 124 L25 126.5 L5 123.5 Z" fill={`url(#${shade})`} /><circle cx="50" cy="31" r="2.6" className="valve" /></>}
      <path d="M20 50 L80 48.5 L81.5 90 L18.5 91.5 Z" className="label" />
    </svg>
    <span className="cm-bag-name">{name.trim().split(/\s+/)[0] || name}</span>
  </span>;
}
