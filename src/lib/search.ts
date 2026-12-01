/**
 * Indexed search. Each record stores its searchable words in lower case, and a query
 * matches the beginning of those words. An anchored, case-sensitive pattern can use
 * the index, whereas a "contains" or case-insensitive pattern would scan every key.
 */
const TITLES = new Set(["dr", "dr.", "prof", "prof."]);
const MAX_TERMS = 5;

function toWords(value: string) {
  return value
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word && !TITLES.has(word));
}

/** Words stored with a record, for example name parts, email and record code. */
export function buildSearchTokens(...values: string[]) {
  return [...new Set(values.flatMap(toWords))];
}

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Every typed word must match the start of some stored word. */
export function searchConditions(search: string | undefined) {
  return toWords(search ?? "")
    .slice(0, MAX_TERMS)
    .map((term) => ({ searchTokens: new RegExp(`^${escapeRegex(term)}`) }));
}
