/** `<input type="date">` value -> ISO instant at the start (or end) of that local day. */
export const dayToIso = (day: string, endOfDay = false) =>
  day ? new Date(`${day}T${endOfDay ? '23:59:59.999' : '00:00:00'}`).toISOString() : '';

/** ISO instant -> `<input type="datetime-local">` value in the user's time zone. */
export function isoToLocalInput(iso: string) {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** `<input type="datetime-local">` value -> ISO instant. */
export const localInputToIso = (value: string) => new Date(value).toISOString();
