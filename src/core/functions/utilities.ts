
// Throw inside a prisma.$transaction to roll it back and send a specific response
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/**
 * Returns a time zone Intl can actually use, or UTC.
 * Browsers report "Etc/Unknown" when the OS zone can't be determined, and Intl throws a
 * RangeError on that (and on any other invalid IANA name).
 */
export function safeTimeZone(timeZone?: string): string | undefined {
  if (!timeZone) return undefined; // no zone given: keep the runtime's local zone, as before
  if (timeZone === "Etc/Unknown") return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return timeZone;
  } catch {
    return "UTC";
  }
}

/** Today's date in the configured time zone, as YYYY-MM-DD (the format NYT's endpoint expects). */
export function todayInTz(timeZone?: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: safeTimeZone(timeZone),
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function tomorrowInTz(timeZone?: string) {
  const date = new Date(`${todayInTz(timeZone)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}