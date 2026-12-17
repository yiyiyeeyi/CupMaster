import { describe, expect, it } from "vitest";
import { altitudeMeters, beanStarter, cupChange, cupTrail, favouriteCup } from "./bean-starter";
import { createBrewDraft, createQuickPrepareDefaults } from "@/application/brew-factory";
import { recipeFixtures } from "@/data/fixtures/recipes";
import type { Brew, FlavorRating } from "./types";

function cup(id: string, day: number, opts: { stars?: FlavorRating; temp?: number; water?: number; notes?: string; grind?: number } = {}): Brew {
  const base = createBrewDraft(recipeFixtures[0], createQuickPrepareDefaults(recipeFixtures[0]), { createId: () => id, now: () => new Date(2026, 10, day, 8).toISOString() });
  const brew: Brew = { ...base, beanId: "bean", executionStatus: "completed", completedAt: base.createdAt,
    flavorFeedback: { id: `f-${id}`, brewId: id, stars: opts.stars, overallImpression: "liked", flavorNotes: [], ...(opts.notes && { freeformNotes: opts.notes }), createdAt: base.createdAt, updatedAt: base.updatedAt } };
  if (opts.temp !== undefined) brew.recipeSnapshot.temperatureCelsius.value = opts.temp;
  if (opts.water !== undefined) brew.recipeSnapshot.totalWaterGrams.value = opts.water;
  if (opts.grind !== undefined) brew.recipeSnapshot.grind = { grinderId: "comandante-c40", format: "single", value: opts.grind };
  return brew;
}

describe("favourite cup", () => {
  it("takes the most stars, newest on a tie, and ignores unrated or unfinished cups", () => {
    const a = cup("a", 18, { stars: 4 }), b = cup("b", 20, { stars: 4 }), c = cup("c", 22), d = { ...cup("d", 24, { stars: 5 }), executionStatus: "in_progress" as const };
    expect(favouriteCup([a, b, c, d])?.id).toBe("b");
    expect(favouriteCup([c])).toBeNull();
  });
});

describe("cup trail", () => {
  it("orders by time and names the first visible change", () => {
    const first = cup("1", 18, { temp: 92, grind: 22 }), finer = cup("2", 20, { temp: 92, grind: 21 }), hotter = cup("3", 22, { temp: 93, grind: 21, stars: 5, notes: "茉莉跑出來，很甜" });
    const trail = cupTrail([hotter, first, finer]);
    expect(trail.map(item => item.change)).toEqual(["第一杯", "磨細一點", "水溫 +1°C"]);
    expect(trail[2].favourite).toBe(true);
    expect(trail[2].feeling).toBe("茉莉跑出來，很甜");
    expect(trail[0].day).toBe("11.18");
  });
  it("reports a ratio change and an unchanged cup", () => {
    const a = cup("a", 1), b = cup("b", 2, { water: a.recipeSnapshot.doseGrams.value * 17 });
    expect(cupChange(a, b)).toBe("粉水比 1:17");
    expect(cupChange(a, cup("c", 3))).toBe("照上一杯");
  });
});

describe("bean starter", () => {
  const current = cup("now", 30).recipeSnapshot;
  it("reuses the favourite cup when there is one", () => {
    const starter = beanStarter({ roastLevel: "淺焙" }, [cup("a", 27, { stars: 3, temp: 91 }), cup("b", 29, { stars: 5, temp: 90, notes: "苦味不見了，水蜜桃很清楚" })], current, 6);
    expect(starter).toMatchObject({ kind: "favourite", temperature: 90, sourceBrewId: "b" });
    expect(starter?.message).toBe(`照你 11.29 最喜歡的那杯：90°C · 1:${current.totalWaterGrams.value / current.doseGrams.value}。`);
    expect(starter?.reason).toContain("苦味不見了");
  });
  it("derives temperature and grind from roast, process and altitude", () => {
    const withGrind = { ...current, grind: { grinderId: "comandante-c40", format: "single" as const, value: 22 } };
    const starter = beanStarter({ roastLevel: "淺焙", process: "水洗", altitude: "2,100 m" }, [], withGrind, 9);
    expect(starter).toMatchObject({ kind: "bean", temperature: 93, grind: { value: 21 } });
    expect(starter?.message).toBe("依這包豆子：水溫 93°C，磨細一格。");
    const natural = beanStarter({ roastLevel: "淺焙", process: "日曬" }, [], current, 3);
    expect(natural?.temperature).toBe(92);
    expect(natural?.reason).toContain("烘焙後 3 天");
    expect(natural?.grind).toBeUndefined();
  });
  it("gives nothing when the roast is unknown", () => {
    expect(beanStarter({ process: "水洗" }, [], current, null)).toBeNull();
  });
  it("reads altitude text", () => {
    expect(altitudeMeters("2,100 m")).toBe(2100);
    expect(altitudeMeters("1900–2100 masl")).toBe(2100);
    expect(altitudeMeters(undefined)).toBeNull();
  });
});
