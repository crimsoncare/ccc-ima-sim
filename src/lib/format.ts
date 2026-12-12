/**
 * Display formatting for simulation times (minutes after the clinic opens).
 */

/** Clock hour at which the clinic opens (5 PM). */
const OPENING_HOUR = 17;

/** "7:58 PM" for a time given in minutes after opening. */
export function clockTime(minutes: number): string {
  const total = Math.round(minutes) + OPENING_HOUR * 60;
  const hour24 = Math.floor(total / 60) % 24;
  const minute = ((total % 60) + 60) % 60;
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${hour24 < 12 ? 'AM' : 'PM'}`;
}

/** "1 h 25 min", "25 min" or "0 min" for a duration in minutes. */
export function duration(minutes: number): string {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function percent(share: number, digits = 0): string {
  return `${(share * 100).toFixed(digits)}%`;
}
