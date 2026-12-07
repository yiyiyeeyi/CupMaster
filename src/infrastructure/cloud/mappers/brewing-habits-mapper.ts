import { ZodError } from "zod";
import type { BrewingHabits } from "@/domain/brewing-habits";
import { brewingHabitsRowSchema, CloudMappingError } from "../cloud-row-schemas";

function parse(input: unknown) {
  try { return brewingHabitsRowSchema.parse(input); }
  catch (error) { if (error instanceof ZodError) throw new CloudMappingError("invalid_row", error.issues[0]?.message ?? "Brewing habits row is invalid."); throw error; }
}
export function toBrewingHabitsRow(userId: string, habits: BrewingHabits, revision = 1, createdAt = habits.updatedAt) {
  return parse({ user_id: userId, payload: habits, revision, created_at: createdAt, updated_at: habits.updatedAt, deleted_at: null });
}
export function fromBrewingHabitsRow(input: unknown): { entity: BrewingHabits; revision: number } {
  const row = parse(input);
  if (row.deleted_at) throw new CloudMappingError("deleted_row", "Brewing habits are deleted.");
  return { entity: row.payload, revision: row.revision };
}
