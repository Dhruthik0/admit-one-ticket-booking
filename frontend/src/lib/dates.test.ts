import { dayToIso, isoToLocalInput, localInputToIso } from './dates';

describe('IST date helpers', () => {
  it('reads a date-time input as India Standard Time', () => {
    expect(localInputToIso('2027-03-05T19:00')).toBe('2027-03-05T13:30:00.000Z');
  });

  it('fills a date-time input with the IST wall-clock time', () => {
    expect(isoToLocalInput('2027-03-05T13:30:00.000Z')).toBe('2027-03-05T19:00');
  });

  it('turns a date filter into the start or end of that day in IST', () => {
    expect(dayToIso('2027-03-05')).toBe('2027-03-04T18:30:00.000Z');
    expect(dayToIso('2027-03-05', true)).toBe('2027-03-05T18:29:59.999Z');
    expect(dayToIso('')).toBe('');
  });
});
