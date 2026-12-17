/** The time ranges a mini board offers. It opens on the first. */
export const boardWindows = ["24h", "7d", "all"] as const;
export type BoardWindow = (typeof boardWindows)[number];
export const defaultBoardWindow: BoardWindow = "24h";

export interface Submitter {
  handle: string;
  problems: number;
  points: number;
}

/** "3 hours ago", in the reader's language, from an ISO time. */
export function ageOf(iso: string, locale: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  const units: [Intl.RelativeTimeFormatUnit, number][] = [["day", 86400], ["hour", 3600], ["minute", 60]];
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  for (const [unit, size] of units) if (seconds >= size) return format.format(-Math.floor(seconds / size), unit);
  return format.format(0, "second");
}
