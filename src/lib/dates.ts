/**
 * Calendar-day helpers. A "day" is a YYYY-MM-DD string in the practice's time zone;
 * the database stores exact UTC instants.
 */
const DAY_MS = 86_400_000;

const toUtcDate = (day: string) => new Date(`${day}T00:00:00Z`);
const toDayString = (date: Date) => date.toISOString().slice(0, 10);

export function addDays(day: string, amount: number) {
  return toDayString(new Date(toUtcDate(day).getTime() + amount * DAY_MS));
}

export function countDays(from: string, to: string) {
  return Math.round((toUtcDate(to).getTime() - toUtcDate(from).getTime()) / DAY_MS) + 1;
}

/** Today's calendar day in the given time zone. */
export function today(timeZone: string, now = new Date()) {
  // The "en-CA" locale writes dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
}

/** How far the time zone is ahead of UTC at the given instant, in milliseconds. */
function zoneOffset(instant: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(instant)
      .map((part) => [part.type, Number(part.value)]),
  );
  const wallClock = Date.UTC(
    parts.year!,
    parts.month! - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return wallClock - Math.floor(instant.getTime() / 1000) * 1000;
}

/** The instant at which a calendar day begins in the given time zone. */
export function startOfDay(day: string, timeZone: string) {
  const utcMidnight = toUtcDate(day).getTime();
  const guess = utcMidnight - zoneOffset(new Date(utcMidnight), timeZone);
  // A second pass corrects days next to a daylight-saving change.
  return new Date(utcMidnight - zoneOffset(new Date(guess), timeZone));
}

/** A `createdAt` condition covering whole days, both ends included. */
export function createdBetween(
  from: string | undefined,
  to: string | undefined,
  timeZone: string,
) {
  if (!from && !to) return undefined;

  return {
    ...(from && { $gte: startOfDay(from, timeZone) }),
    ...(to && { $lt: startOfDay(addDays(to, 1), timeZone) }),
  };
}

export type Interval = "day" | "week" | "month";

/** First day of the day, Monday-based week or month that contains `day`. */
export function periodStart(day: string, interval: Interval) {
  if (interval === "month") return `${day.slice(0, 7)}-01`;
  if (interval === "week") {
    const daysSinceMonday = (toUtcDate(day).getUTCDay() + 6) % 7;
    return addDays(day, -daysSinceMonday);
  }
  return day;
}

/** Every period between two days, so charts can also show empty ones. */
export function listPeriods(from: string, to: string, interval: Interval) {
  const periods = new Set<string>();
  for (let day = from; day <= to; day = addDays(day, 1)) {
    periods.add(periodStart(day, interval));
  }
  return [...periods];
}
