import { z } from "zod";
import { NEWEST_FIRST } from "./pagination.js";
import { optionalFilter } from "./validation.js";

/**
 * Sorting is limited to a fixed list of columns per list. A column name from the
 * query string is never passed to the database unless it is on that list, and every
 * listed column has an index that supports the order.
 */
export const sortShape = <const Fields extends readonly [string, ...string[]]>(
  fields: Fields,
) => ({
  sort: optionalFilter(z.enum(fields, { error: "Choose a column from the list." })),
  order: optionalFilter(z.enum(["asc", "desc"], { error: "Use asc or desc." })),
});

type SortSpec = Record<string, 1 | -1>;

/** Without a chosen column, the newest records come first. */
export function toSort(
  sort: string | undefined,
  order: "asc" | "desc" | undefined,
): SortSpec {
  if (!sort) return { ...NEWEST_FIRST };
  const direction = order === "desc" ? -1 : 1;
  // `_id` goes in the same direction, so equal values keep a stable order and a
  // record never appears on two pages.
  return { [sort]: direction, _id: direction };
}
