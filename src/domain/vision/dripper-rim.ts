/**
 * 找濾杯口：在對準框（正方形 ROI 的灰階小圖）裡，看有沒有一圈「亮暗分界」繞著中心。
 *
 * 做法很單純：從中心往外打 72 條線，在每個半徑量「外面一點」減「裡面一點」的亮度差。
 * 濾杯口是一圈完整的邊，所以在某個半徑上，大部分方向都會同時有明顯的亮度差。
 * coverage＝在最好的那個半徑上，有邊的方向佔幾成（0–1）。
 *
 * 這不是辨識濾杯，只是「框裡有沒有一圈圓的邊、在不在容許範圍內」。
 * 半徑以框的半邊長為 1：虛線圈（濾杯口該在的地方）在 0.8，容許範圍 0.6–1.0。
 */
export interface DripperRimOptions {
  /** 容許範圍：最小、最大半徑（框半邊長的比例） */
  minRadius?: number;
  maxRadius?: number;
  /** 量幾個方向 */
  angles?: number;
  /** 亮度差多少才算有邊（0–255） */
  edgeThreshold?: number;
}

export interface DripperRimMeasurement {
  /** 最好的那一圈，有邊的方向佔幾成 */
  coverage: number;
  /** 那一圈的半徑（框半邊長的比例） */
  radius: number;
}

export const DRIPPER_RIM_TARGET_RADIUS = 0.8;

export function measureDripperRim(gray: ArrayLike<number>, width: number, height: number, options: DripperRimOptions = {}): DripperRimMeasurement {
  const minRadius = options.minRadius ?? 0.6, maxRadius = options.maxRadius ?? 1, angles = options.angles ?? 72, threshold = options.edgeThreshold ?? 18;
  if (width < 8 || height < 8 || gray.length < width * height) return { coverage: 0, radius: DRIPPER_RIM_TARGET_RADIUS };
  const cx = (width - 1) / 2, cy = (height - 1) / 2, half = Math.min(width, height) / 2;
  const at = (x: number, y: number) => {
    const ix = Math.round(x), iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= width || iy >= height) return null;
    return gray[iy * width + ix];
  };
  const gap = Math.max(1.5, half * .04), step = Math.max(1, half * .025);
  const radii: number[] = [];
  for (let r = minRadius * half; r <= maxRadius * half - gap * .5; r += step) radii.push(r);
  if (!radii.length) return { coverage: 0, radius: DRIPPER_RIM_TARGET_RADIUS };

  // edge[a][k]：第 a 個方向、第 k 個半徑的邊，+1＝外面比較亮、-1＝外面比較暗、0＝沒有邊。
  // 一圈真的杯口，邊的方向會一致；雜訊的方向是亂的。
  const edge: number[][] = [];
  for (let a = 0; a < angles; a += 1) {
    const theta = a / angles * Math.PI * 2, dx = Math.cos(theta), dy = Math.sin(theta);
    edge.push(radii.map(r => {
      const inside = at(cx + dx * (r - gap), cy + dy * (r - gap)), outside = at(cx + dx * (r + gap), cy + dy * (r + gap));
      if (inside === null || outside === null) return 0;
      const diff = outside - inside;
      return diff >= threshold ? 1 : diff <= -threshold ? -1 : 0;
    }));
  }
  // 濾杯不一定正好在中心、也可能有點橢圓：每個方向允許前後差一格半徑
  let best = 0, bestExact = 0, bestIndex = 0;
  for (let k = 0; k < radii.length; k += 1) for (const sign of [1, -1]) {
    let hits = 0, exact = 0;
    for (let a = 0; a < angles; a += 1) {
      if (edge[a][k] === sign) exact += 1;
      if (edge[a][k] === sign || edge[a][k - 1] === sign || edge[a][k + 1] === sign) hits += 1;
    }
    const coverage = hits / angles;
    if (coverage > best || (coverage === best && exact > bestExact)) { best = coverage; bestExact = exact; bestIndex = k; }
  }
  return { coverage: best, radius: radii[bestIndex] / half };
}
