/** 「這杯想要」：常用選項＋一句自己的話，存成 snapshot.userGoal（最多 120 字）。 */
export const BREW_GOAL_CHIPS = ["更甜", "更乾淨", "少一點苦", "上次太酸", "淡一點", "濃一點"] as const;
export const BREW_GOAL_MAX = 120;
const SEP = "、";

export interface BrewGoalParts { chips: string[]; text: string }

export function parseBrewGoal(goal: string | undefined): BrewGoalParts {
  const parts = (goal ?? "").split(SEP).map(part => part.trim()).filter(Boolean);
  const chips: string[] = [];
  let index = 0;
  while (index < parts.length && (BREW_GOAL_CHIPS as readonly string[]).includes(parts[index]) && !chips.includes(parts[index])) chips.push(parts[index++]);
  return { chips, text: parts.slice(index).join(SEP) };
}

export function composeBrewGoal({ chips, text }: BrewGoalParts): string {
  const ordered = BREW_GOAL_CHIPS.filter(chip => chips.includes(chip));
  return [...ordered, text.trim()].filter(Boolean).join(SEP).slice(0, BREW_GOAL_MAX);
}

export function toggleBrewGoalChip(parts: BrewGoalParts, chip: string): BrewGoalParts {
  const chips = parts.chips.includes(chip) ? parts.chips.filter(item => item !== chip) : [...parts.chips, chip];
  // 「淡一點」和「濃一點」不會同時成立。
  const opposite = chip === "淡一點" ? "濃一點" : chip === "濃一點" ? "淡一點" : null;
  return { ...parts, chips: opposite && !parts.chips.includes(chip) ? chips.filter(item => item !== opposite) : chips };
}
