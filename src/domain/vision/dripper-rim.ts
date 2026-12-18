/**
 * 找濾杯口：在對準框（正方形 ROI 的灰階小圖）裡，看有沒有一圈「亮暗分界」繞著中心。
 *
 * 做法很單純：從中心往外打 72 條線，在每個半徑量「外面一點」減「裡面一點」的亮度差。
 * 濾杯口是一圈完整的邊，所以在某個半徑上，大部分方向都會同時有明顯的亮度差。
 * coverage＝在最好的那個半徑上，有邊的方向佔幾成（0–1），扣掉整張圖到處都有的邊（布紋），而且四個象限都要有。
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
  // 先把畫面稍微抹平：布紋、桌面紋理這種細碎的亮暗會被抹掉，杯口那種大片的亮暗分界留下來
  const blur = Math.max(1, Math.round(Math.min(width, height) * .02));
  const smooth = boxBlur(gray, width, height, blur);
  const at = (x: number, y: number) => {
    const ix = Math.round(x), iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= width || iy >= height) return null;
    return smooth[iy * width + ix];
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
  // 濾杯不一定正好在中心、也可能有點橢圓：每個方向允許前後差一格半徑。
  // 布紋、木紋這種「到處都是邊」的畫面，每個半徑都會有很多方向命中，所以：
  // 1. 扣掉背景：同一個方向（亮暗方向相同）在其他半徑平均命中幾成，杯口那一圈要明顯比背景多；
  // 2. 四個象限都要有：一條斜過去的布邊或桌緣只會出現在一兩邊，真正的杯口一圈都有。
  const hitAt = (a: number, k: number, sign: number) => edge[a][k] === sign || edge[a][k - 1] === sign || edge[a][k + 1] === sign;
  const ratio = (k: number, sign: number, from: number, to: number) => {
    let hits = 0;
    for (let a = from; a < to; a += 1) if (hitAt(a, k, sign)) hits += 1;
    return hits / Math.max(1, to - from);
  };
  const quarter = Math.max(1, Math.floor(angles / 4));
  let best = 0, bestExact = 0, bestIndex = 0, ties: number[] = [];
  for (const sign of [1, -1]) {
    const whole = radii.map((_, k) => ratio(k, sign, 0, angles));
    for (let k = 0; k < radii.length; k += 1) {
      const others = whole.filter((_, j) => Math.abs(j - k) > 2);
      const background = others.length ? others.reduce((sum, value) => sum + value, 0) / others.length : 0;
      let weakest = 1;
      for (let q = 0; q < 4; q += 1) weakest = Math.min(weakest, ratio(k, sign, q * quarter, q === 3 ? angles : (q + 1) * quarter));
      const ring = Math.min(whole[k], weakest + .3);
      const coverage = Math.max(0, (ring - background) / Math.max(.25, 1 - background));
      let exact = 0;
      for (let a = 0; a < angles; a += 1) if (edge[a][k] === sign) exact += 1;
      if (coverage > best + 1e-9 || (Math.abs(coverage - best) <= 1e-9 && exact > bestExact)) { best = coverage; bestExact = exact; bestIndex = k; ties = [k]; }
      else if (Math.abs(coverage - best) <= 1e-9 && exact === bestExact && ties.length && k === ties[ties.length - 1] + 1) ties.push(k);
    }
  }
  // 抹平後杯口的邊會橫跨好幾格半徑，取中間那格
  if (ties.length > 1) bestIndex = ties[Math.floor(ties.length / 2)];
  return { coverage: best, radius: radii[bestIndex] / half };
}

/** 方框平均（積分圖），r＝半徑（像素） */
function boxBlur(gray: ArrayLike<number>, width: number, height: number, r: number): Float32Array {
  const sum = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y += 1) {
    let row = 0;
    for (let x = 0; x < width; x += 1) { row += gray[y * width + x]; sum[(y + 1) * (width + 1) + x + 1] = sum[y * (width + 1) + x + 1] + row; }
  }
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(width, x + r + 1), y1 = Math.min(height, y + r + 1);
    out[y * width + x] = (sum[y1 * (width + 1) + x1] - sum[y0 * (width + 1) + x1] - sum[y1 * (width + 1) + x0] + sum[y0 * (width + 1) + x0]) / ((x1 - x0) * (y1 - y0));
  }
  return out;
}
