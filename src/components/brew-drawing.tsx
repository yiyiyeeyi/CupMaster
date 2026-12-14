"use client";

/**
 * 不開鏡頭的沖煮畫面（原型 live.js .nocam / offA，2026-12-13 定案）：白紙上墨線畫的手沖壺嘴、濾杯、杯子。
 * - 倒水時壺嘴往下傾、0.5 秒後藍色水滴快快地落下；停手時抬回去、水先停。
 * - 濾杯裡的水跟著倒水升高、停了慢慢降下去，咖啡一滴一滴落進杯子。
 * - 咖啡是剪紙（顆粒圖樣＋毛邊），萃取液 #a66e3c。
 * level：濾杯裡的水 0–1。cup：杯子滿了幾成 0–1。pouring：正在倒。dripping：咖啡在滴。
 */
export function BrewDrawing({ level, cup, pouring, dripping, started }: { level: number; cup: number; pouring: boolean; dripping: boolean; started: boolean }) {
  const y = 146 - level * 44, hw = 4 + (150 - y) / 58 * 38;
  const fy = 228 - Math.min(1, cup) * 56;
  const drop = "M83 52.4c1.3 1.9 2 3 2 3.9a2 2 0 0 1-4 0c0-.9.7-2 2-3.9z";
  const coffeeDrop = "M100 153c1.4 2 2.2 3.2 2.2 4.2a2.2 2.2 0 0 1-4.4 0c0-1 .8-2.2 2.2-4.2z";
  return <svg className="cm-bd" viewBox="0 0 200 240" aria-hidden="true" data-pouring={pouring ? "" : undefined}>
    <defs>
      <clipPath id="bdCn"><path d="M56 91L144 91L104 151L96 151Z" /></clipPath>
      <pattern id="bdGr" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#5a3a26" /><circle cx="1" cy="1" r=".6" fill="#7a5238" /><circle cx="3" cy="2.9" r=".5" fill="#7a5238" /></pattern>
      <filter id="bdRg" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves={2} seed={7} /><feDisplacementMap in="SourceGraphic" scale={2.4} /></filter>
      <clipPath id="bdSv"><path d="M66 166C64 192 66 214 72 226C90 231 110 231 128 226C134 214 136 192 134 166Z" /></clipPath>
    </defs>
    <g className={`kt${pouring ? " on" : ""}`}><path className="ln" d="M-8 74C8 70 21 57 29 41C37 25 55 21 68 31C72.6 34.8 76.6 38.4 79.4 42.6M-8 80.4C10 76.2 24 62.4 32 45.8C39 31.8 53 29.2 63.8 36.6C70 40.8 75.4 44.8 79.4 48.6C80.8 50 81.9 51.2 82.9 53M79.4 42.6L82.9 53" /></g>
    <g className={`kd${pouring ? " on" : ""}`}>{[0, 1, 2, 3, 4].map(i => <path key={i} d={drop} />)}</g>
    <path className="ln" d="M50 90C82 87 118 87 150 90M58 93C72 116 86 136 96 150C98 152 102 152 104 150C114 136 128 116 142 93M143 101C158 100 160 118 133 120M84 100C90 118 96 132 99 146M116 100C110 118 104 132 101 146" />
    <g clipPath="url(#bdCn)"><g filter="url(#bdRg)"><rect className="w" x="40" y={y} width="120" height={Math.max(0, 152 - y)} /><path className="b" d="M60 151C70 136 84 131 100 131C116 131 130 136 140 151Z" /></g></g>
    <path className="wt" style={{ opacity: started && level > .05 ? 1 : 0 }} d={`M${100 - hw + 3} ${y}C${100 - hw / 3} ${y - 1.5} ${100 + hw / 3} ${y + 1.5} ${100 + hw - 3} ${y}`} />
    <g className={`dp${dripping ? " on" : ""}`}><path d={coffeeDrop} /></g>
    <g className={`dp dp2${dripping && level > .25 ? " on" : ""}`}><path d={coffeeDrop} /></g>
    <g clipPath="url(#bdSv)"><rect className="cf" filter="url(#bdRg)" x="50" y={fy} width="100" height="70" /><path className="cfl" d={`M50 ${fy}C80 ${fy - 1.6} 120 ${fy + 1.6} 150 ${fy}`} /></g>
    <path className="ln" d="M62 160C90 157 110 157 138 160M66 162C64 190 66 214 72 226C90 231 110 231 128 226C134 214 136 190 134 162M134 172C148 172 150 196 132 200" />
  </svg>;
}

/**
 * 原型 live.js nc() 的節奏：每一段開始倒（悶蒸 10 秒、其他 14 秒），水位往上；停手後慢慢降；最後一段倒完 30 秒內滴完。
 * stageStarts：每一段開始的秒數。t：已經沖了幾秒。total：預計總時間。
 */
export function brewDrawingState({ t, stageIndex, stageElapsed, stageCount, running, total }: { t: number; stageIndex: number; stageElapsed: number; stageCount: number; running: boolean; total: number }) {
  const pourFor = stageIndex === 0 ? 10 : 14;
  const pouring = running && stageIndex < stageCount && stageElapsed < pourFor;
  const level = t <= 0 ? 0 : Math.min(1, pouring ? Math.min(1, stageElapsed / 12) : Math.max(stageIndex < stageCount - 1 ? .06 : 0, 1 - (stageElapsed - pourFor) / (stageIndex < stageCount - 1 ? 22 : 30)));
  return { pouring, level, cup: total > 0 ? Math.min(1, t / total) : 0, dripping: running && t > 6 && level > .05, started: t > 0 };
}
