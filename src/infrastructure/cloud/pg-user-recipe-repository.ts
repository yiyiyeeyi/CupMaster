import "server-only";
import { ZodError } from "zod";
import type { UserRecipeSyncRecord } from "@/domain/user-recipe";
import type { OwnerStore } from "./owner-store";
import { CloudMappingError, userRecipeRowSchema } from "./cloud-row-schemas";
import { mapPostgrestError, mapRepositoryException, remoteFailure } from "./repository-errors";
import type { RemoteResult } from "./remote-repository-contracts";

type Versioned<T> = { entity: T; revision: number };
const TABLE = "user_recipes";

function parseRow(input: unknown) {
  try { return userRecipeRowSchema.parse(input); }
  catch (error) { if (error instanceof ZodError) throw new CloudMappingError("invalid_row", error.issues[0]?.message ?? "Stored row is invalid."); throw error; }
}
export function toUserRecipeRow(userId: string, record: UserRecipeSyncRecord, revision = 1, at = new Date().toISOString()) {
  const stamp = record.deletedAt ?? record.recipe?.currentVersion.createdAt ?? at;
  return parseRow({ user_id: userId, id: record.id, payload: record.recipe, revision, created_at: stamp, updated_at: stamp, deleted_at: record.deletedAt });
}
export function fromUserRecipeRow(input: unknown): Versioned<UserRecipeSyncRecord> {
  const row = parseRow(input);
  return { entity: { id: row.id, recipe: row.payload, deletedAt: row.deleted_at }, revision: row.revision };
}

/** 我的配方（user_recipes），只碰登入者自己的列；墓碑也讀出來，讓別台裝置跟著刪。 */
export class PgUserRecipeRepository {
  constructor(private readonly client: OwnerStore) {}

  async list(): Promise<RemoteResult<Array<Versioned<UserRecipeSyncRecord>>>> {
    const { data, error } = await this.client.from(TABLE).select("*").eq("user_id", this.client.userId).order("updated_at", { ascending: true });
    if (error) return mapPostgrestError(error);
    try { return { ok: true, value: (data ?? []).map(row => fromUserRecipeRow(row)) }; } catch (cause) { return mapRepositoryException(cause); }
  }

  async write(record: UserRecipeSyncRecord, expectedRevision?: number): Promise<RemoteResult<Versioned<UserRecipeSyncRecord>>> {
    try {
      const row = toUserRecipeRow(this.client.userId, record, (expectedRevision ?? 0) + 1);
      if (expectedRevision === undefined) {
        const result = await this.client.from(TABLE).insert(row).select("*").single();
        return result.error ? mapPostgrestError(result.error) : { ok: true, value: fromUserRecipeRow(result.data) };
      }
      const { user_id: _owner, id: _id, created_at: _created, ...update } = row;
      void _owner; void _id; void _created;
      const result = await this.client.from(TABLE).update(update).eq("user_id", this.client.userId).eq("id", record.id).eq("revision", expectedRevision).select("*").maybeSingle();
      if (result.error) return mapPostgrestError(result.error);
      return result.data ? { ok: true, value: fromUserRecipeRow(result.data) } : remoteFailure("revision_conflict", "The cloud recipe changed before this write completed.");
    } catch (cause) { return mapRepositoryException(cause); }
  }
}
