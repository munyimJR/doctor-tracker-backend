import type { Model, QueryFilter } from "mongoose";

export function toPage<T>(data: T[], page: number, limit: number, total: number) {
  return {
    data,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

/**
 * Counting every record does not need a query: MongoDB keeps that number in the
 * collection's metadata. Filtered counts use the same index as the list.
 */
export function countMatching<T>(model: Model<T>, filter: QueryFilter<T>) {
  return Object.keys(filter).length === 0
    ? model.estimatedDocumentCount()
    : model.countDocuments(filter);
}

/** Newest first. `_id` breaks ties, so a record never appears on two pages. */
export const NEWEST_FIRST = { createdAt: -1, _id: -1 } as const;
