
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

/** Today's date in the configured time zone, as YYYY-MM-DD (the format NYT's endpoint expects). */
export function todayInTz(timeZone?: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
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