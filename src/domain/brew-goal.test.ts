import { describe, expect, it } from "vitest";
import { composeBrewGoal, parseBrewGoal, toggleBrewGoalChip } from "./brew-goal";

describe("brew goal chips", () => {
  it("round-trips chips and free text through userGoal", () => {
    const goal = composeBrewGoal({ chips: ["少一點苦", "更甜"], text: " 想喝冰的 " });
    expect(goal).toBe("更甜、少一點苦、想喝冰的");
    expect(parseBrewGoal(goal)).toEqual({ chips: ["更甜", "少一點苦"], text: "想喝冰的" });
  });
  it("keeps older free-form goals as text", () => {
    expect(parseBrewGoal("想試試看偏甜的口感")).toEqual({ chips: [], text: "想試試看偏甜的口感" });
    expect(parseBrewGoal(undefined)).toEqual({ chips: [], text: "" });
  });
  it("treats lighter and stronger as opposites", () => {
    const lighter = toggleBrewGoalChip({ chips: ["濃一點"], text: "" }, "淡一點");
    expect(lighter.chips).toEqual(["淡一點"]);
    expect(toggleBrewGoalChip(lighter, "淡一點").chips).toEqual([]);
  });
  it("caps the stored goal at 120 characters", () => {
    expect(composeBrewGoal({ chips: [], text: "字".repeat(200) })).toHaveLength(120);
  });
});
