import { z } from "zod";
import { storedGrindSettingSchema } from "./grinders";

/**
 * 沖煮習慣 (screen 18): optional personal defaults for Quick Prepare. Every field is optional —
 * habits never gate brewing. Stored locally and, for signed-in users, in the brewing_habits table.
 * Validated as a stored contract (independent of the current grinder registry) so a later
 * registry change can never make saved habits unreadable.
 */
export const brewingHabitsSchema = z.object({
  /** Default grinder; may be set without a setting. */
  grinderId: z.string().trim().min(1).max(180).optional(),
  /** Default setting for that grinder. */
  grind: storedGrindSettingSchema.optional(),
  dripper: z.string().trim().min(1).max(80).optional(),
  brewTemperatureMode: z.enum(["hot", "iced"]).optional(),
  /** Ice for the iced default; only meaningful with brewTemperatureMode "iced". */
  iceGrams: z.number().finite().positive().max(1000).optional(),
  doseGrams: z.number().finite().positive().max(100).optional(),
  updatedAt: z.iso.datetime(),
}).superRefine((value, context) => {
  if (value.grind && value.grinderId && value.grind.grinderId !== value.grinderId) context.addIssue({ code: "custom", path: ["grind"], message: "預設刻度必須屬於預設磨豆機。" });
  if (value.iceGrams !== undefined && value.brewTemperatureMode !== "iced") context.addIssue({ code: "custom", path: ["iceGrams"], message: "只有冰沖可記錄冰塊。" });
});
export type BrewingHabits = z.infer<typeof brewingHabitsSchema>;

/** Same default the Quick Prepare control uses when switching to iced. */
export const DEFAULT_ICED_ICE_GRAMS = 100;

/** Normalizes an edit: a grind implies its grinder; switching to hot drops the ice amount. */
export function normalizeBrewingHabits(input: Omit<BrewingHabits, "updatedAt">, updatedAt: string): BrewingHabits {
  const next: BrewingHabits = { ...input, updatedAt };
  if (next.grind) next.grinderId = next.grind.grinderId;
  if (next.brewTemperatureMode !== "iced") delete next.iceGrams;
  return brewingHabitsSchema.parse(next);
}

export function hasBrewingHabits(value: BrewingHabits | null | undefined): value is BrewingHabits {
  return !!value && [value.grinderId, value.grind, value.dripper, value.brewTemperatureMode, value.doseGrams].some(item => item !== undefined);
}
