import { describe, expect, it } from "vitest";
import { roastAgeDays, roastAgeNote } from "./beans";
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

describe("roastAgeNote", () => {
  it("says where the bag is in its life", () => {
    expect(roastAgeNote(3)).toBe("烘焙後第 3 天，還在養豆，味道會越來越開。");
    expect(roastAgeNote(14)).toBe("烘焙後第 14 天，正是好喝的時候。");
    expect(roastAgeNote(30)).toBe("烘焙後第 30 天，香氣開始變淡，早點喝完。");
    expect(roastAgeNote(null)).toBeNull();
  });
});
