import { describe, expect, it } from "vitest";
import { roastAgeDays } from "./beans";
describe("roastAgeDays", () => {
  it("counts local calendar days since roasting", () => {
    expect(roastAgeDays("2026-12-02", new Date(2026, 11, 8, 23, 30))).toBe(6);
    expect(roastAgeDays("2026-12-08", new Date(2026, 11, 8, 0, 5))).toBe(0);
  });
  it("returns null for missing, malformed or future dates", () => {
    expect(roastAgeDays(undefined, new Date(2026, 11, 8))).toBeNull();
    expect(roastAgeDays("12/02", new Date(2026, 11, 8))).toBeNull();
    expect(roastAgeDays("2026-12-09", new Date(2026, 11, 8))).toBeNull();
  });
});
