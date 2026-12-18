import { describe, expect, it } from "vitest";
import { measureDripperRim } from "./dripper-rim";

/** 畫一張灰階圖：中心一個亮圓（濾杯口），外面暗。 */
function disc(size: number, radiusFraction: number, offset = 0, noise = 0) {
  const gray = new Uint8ClampedArray(size * size), c = (size - 1) / 2, r = radiusFraction * size / 2;
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const inside = Math.hypot(x - c - offset, y - c) <= r;
    gray[y * size + x] = (inside ? 200 : 60) + (rand() - .5) * noise;
  }
  return gray;
}

describe("measureDripperRim", () => {
  it("finds a full rim inside the allowed range", () => {
    const result = measureDripperRim(disc(120, .8), 120, 120);
    expect(result.coverage).toBeGreaterThan(.9);
    expect(result.radius).toBeCloseTo(.8, 1);
  });

  it("tolerates a dripper a little off centre", () => {
    expect(measureDripperRim(disc(120, .78, 5), 120, 120).coverage).toBeGreaterThan(.6);
  });

  it("does not find a rim that is far too small", () => {
    expect(measureDripperRim(disc(120, .3), 120, 120).coverage).toBeLessThan(.2);
  });

  it("does not find a rim in a flat or noisy frame", () => {
    expect(measureDripperRim(new Uint8ClampedArray(120 * 120).fill(128), 120, 120).coverage).toBe(0);
    const noisy = new Uint8ClampedArray(120 * 120);
    let seed = 3;
    for (let i = 0; i < noisy.length; i += 1) noisy[i] = 128 + (((seed = (seed * 16807) % 2147483647) / 2147483647) - .5) * 20;
    expect(measureDripperRim(noisy, 120, 120).coverage).toBeLessThan(.3);
  });

  it("does not mistake fabric texture or a straight edge for a rim", () => {
    const size = 120, fabric = new Uint8ClampedArray(size * size);
    let seed = 11;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // 粗布紋：一格一格的亮暗塊，對比很強
    const cells = Array.from({ length: 40 * 40 }, () => 60 + rand() * 140);
    for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) fabric[y * size + x] = cells[Math.floor(y / 3) * 40 + Math.floor(x / 3)];
    expect(measureDripperRim(fabric, size, size).coverage).toBeLessThan(.55);
    // 一條斜斜的布邊：左上亮、右下暗
    const band = new Uint8ClampedArray(size * size);
    for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) band[y * size + x] = x + y < size * 1.1 ? 190 : 70;
    expect(measureDripperRim(band, size, size).coverage).toBeLessThan(.55);
  });

  it("finds only part of the rim when half of it is out of the frame", () => {
    expect(measureDripperRim(disc(120, .8, 40), 120, 120).coverage).toBeLessThan(.6);
  });

  it("returns nothing for frames that are too small", () => {
    expect(measureDripperRim(new Uint8ClampedArray(4), 2, 2).coverage).toBe(0);
  });
});
