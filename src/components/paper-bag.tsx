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

/** 沒拍照的豆袋：畫的紙袋＋白標籤上印刷字豆名（原型 polish.js；手寫字只留給人寫的話）。外觀（角度、陰影、大小）由 className 決定。 */
export function PaperBag({ name, className, tone = "white" }: { name: string; className?: string; tone?: BagTone }) {
  const shade = `bag${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return <span className={className ? `cm-bag ${className}` : "cm-bag"} data-tone={tone}>
    {/* 剪紙感：霧面紙色、細細的紙纖維顆粒、剪刀剪出來微微不平的邊；不加亮面反光 */}
    <svg viewBox="0 0 100 130" aria-hidden="true">
      {/* 濾鏡範圍限在袋子本身：iPhone Safari 會把範圍外的淡顆粒連陰影一起畫成灰方框 */}
      <defs>
        <filter id={`${shade}e`} x="-2%" y="-2%" width="104%" height="104%" colorInterpolationFilters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves={2} seed={7} /><feDisplacementMap in="SourceGraphic" scale={1.6} /></filter>
        <filter id={`${shade}g`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves={1} seed={3} /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .36 -.14" /><feComposite in2="SourceGraphic" operator="in" /></filter>
      </defs>
      <g filter={`url(#${shade}e)`}>
        <path d="M3 8.5C3 5.5 5 3.5 8 3.5H92C95 3.5 97 5.5 97 8.5V123C97 125.8 95 128 92.2 128H7.8C5 128 3 125.8 3 123Z" className="bag" />
        <path d="M3 8.5C3 5.5 5 3.5 8 3.5H92C95 3.5 97 5.5 97 8.5V123C97 125.8 95 128 92.2 128H7.8C5 128 3 125.8 3 123Z" filter={`url(#${shade}g)`} />
        <path d="M3 20H97" className="seam" />
        <rect x="20" y="49" width="60" height="41" rx="1" className="label" />
      </g>
      <circle cx="50" cy="34" r="3.4" className="valve" />
      <path d="M38 82H62" className="rule" />
    </svg>
    {(() => { const label = name.trim().split(/\s+/)[0] || name; return <span className={label.length > 3 ? "cm-bag-name is-long" : "cm-bag-name"}>{label}</span>; })()}
  </span>;
}
