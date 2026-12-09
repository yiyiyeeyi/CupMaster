import { describe, expect, it } from "vitest";
import { maskToAlpha } from "./bag-cutout";

describe("bag cutout mask", () => {
  it("turns confidence into soft alpha and finds the bag box", () => {
    const w = 4, h = 3, c = new Float32Array(w * h);
    c[1 * w + 1] = 0.9; c[1 * w + 2] = 0.5; c[0] = 0.1;
    const { alpha, box } = maskToAlpha(c, w, h);
    expect(alpha[1 * w + 1]).toBe(255);
    expect(alpha[1 * w + 2]).toBe(128);
    expect(alpha[0]).toBe(0);
    expect(box).toEqual({ x: 1, y: 1, w: 2, h: 1 });
  });
  it("reports no bag when nothing is foreground", () => {
    expect(maskToAlpha(new Float32Array(6), 3, 2).box).toBeNull();
  });
});
