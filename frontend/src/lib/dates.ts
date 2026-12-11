/**
 * The app is India-based: every date is shown and entered in India Standard Time,
 * whatever time zone the viewer's device uses. India has no daylight saving, so
 * IST is always exactly UTC+05:30.
 */
export const TIME_ZONE = 'Asia/Kolkata';
const IST_OFFSET = '+05:30';
const IST_OFFSET_MS = 330 * 60_000;

/** The IST wall-clock time as a Date whose UTC fields read as IST (for day/hour arithmetic). */
const asIstWallClock = (date: Date) => new Date(date.getTime() + IST_OFFSET_MS);

/** Days since the epoch, counted in IST calendar days. */
export const istDayNumber = (date: Date) => Math.floor(asIstWallClock(date).getTime() / 86_400_000);

/** Hour of the day (0-23) in IST. */
export const istHour = (date: Date) => asIstWallClock(date).getUTCHours();

/** `<input type="date">` value -> ISO instant at the start (or end) of that IST day. */
export const dayToIso = (day: string, endOfDay = false) =>
  day ? new Date(`${day}T${endOfDay ? '23:59:59.999' : '00:00:00'}${IST_OFFSET}`).toISOString() : '';

/** ISO instant -> `<input type="datetime-local">` value showing IST wall-clock time. */
export const isoToLocalInput = (iso: string) => asIstWallClock(new Date(iso)).toISOString().slice(0, 16);

/** `<input type="datetime-local">` value, read as IST -> ISO instant. */
export const localInputToIso = (value: string) => new Date(`${value}:00${IST_OFFSET}`).toISOString();
