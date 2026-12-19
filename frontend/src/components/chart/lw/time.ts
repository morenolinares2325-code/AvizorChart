/** Milliseconds since epoch. Never uses a bar index as a fake timeline. */
export function timestampForDate(date: string, _index = 0): number {
  const raw = date.trim();
  if (/^\d{10}$/.test(raw)) {
    return Number(raw) * 1000;
  }
  if (/^\d{13}$/.test(raw)) {
    return Number(raw);
  }
  const day = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (day) {
    return Date.UTC(Number(day[1]), Number(day[2]) - 1, Number(day[3]));
  }
  const clock = raw.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (clock) {
    return Date.UTC(
      Number(clock[1]),
      Number(clock[2]) - 1,
      Number(clock[3]),
      Number(clock[4]),
      Number(clock[5]),
      Number(clock[6] ?? 0),
    );
  }
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}
