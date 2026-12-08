import "server-only";
import type { OwnerStore } from "./owner-store";
import type { BrewingHabits } from "@/domain/brewing-habits";
import { fromBrewingHabitsRow, toBrewingHabitsRow } from "./mappers/brewing-habits-mapper";
import { mapPostgrestError, mapRepositoryException, remoteFailure } from "./repository-errors";
import type { RemoteBrewingHabitsRepository, RemoteResult } from "./remote-repository-contracts";

type Versioned<T> = { entity: T; revision: number };

/** Owner-scoped 沖煮習慣: OwnerStore adds the user_id predicate to every statement; reads repeat it explicitly. */
export class PgBrewingHabitsRepository implements RemoteBrewingHabitsRepository {
  constructor(private readonly client: OwnerStore) {}

  async read(): Promise<RemoteResult<Versioned<BrewingHabits> | null>> {
    const { data, error } = await this.client.from("brewing_habits").select("*").eq("user_id", this.client.userId).is("deleted_at", null).maybeSingle();
    if (error) return mapPostgrestError(error);
    if (!data) return { ok: true, value: null };
    try { return { ok: true, value: fromBrewingHabitsRow(data) }; } catch (cause) { return mapRepositoryException(cause); }
  }

  /** Without a revision this inserts (a second insert hits the primary key); with one it is a compare-and-set update. */
  async write(habits: BrewingHabits, expectedRevision?: number): Promise<RemoteResult<Versioned<BrewingHabits>>> {
    try {
      const row = toBrewingHabitsRow(this.client.userId, habits, (expectedRevision ?? 0) + 1);
      if (expectedRevision === undefined) {
        const result = await this.client.from("brewing_habits").insert(row).select("*").single();
        return result.error ? mapPostgrestError(result.error) : { ok: true, value: fromBrewingHabitsRow(result.data) };
      }
      const { user_id: _owner, created_at: _created, ...update } = row;
      void _owner; void _created;
      const result = await this.client.from("brewing_habits").update(update).eq("user_id", this.client.userId).eq("revision", expectedRevision).is("deleted_at", null).select("*").maybeSingle();
      if (result.error) return mapPostgrestError(result.error);
      return result.data ? { ok: true, value: fromBrewingHabitsRow(result.data) } : remoteFailure("revision_conflict", "The cloud brewing habits changed before this write completed.");
    } catch (cause) { return mapRepositoryException(cause); }
  }
}
