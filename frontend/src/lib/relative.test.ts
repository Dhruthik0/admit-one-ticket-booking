import { startsIn } from './relative';

// All times are India Standard Time, whatever time zone the test machine uses.
const now = new Date('2027-03-04T10:00:00+05:30'); // Thursday 4 March, 10 AM IST
const ist = (local: string) => new Date(`${local}+05:30`).toISOString();

describe('startsIn (IST calendar days)', () => {
  it('says "Started" once the start time has passed', () => {
    expect(startsIn(ist('2027-03-04T09:00:00'), now)).toBe('Started');
  });

  it('says "Today" for a daytime start later today and "Tonight" from 5 PM', () => {
    expect(startsIn(ist('2027-03-04T14:00:00'), now)).toBe('Today');
    expect(startsIn(ist('2027-03-04T19:00:00'), now)).toBe('Tonight');
  });

  it('says "Tomorrow" for the next calendar day, even if under 24 hours away', () => {
    expect(startsIn(ist('2027-03-05T08:00:00'), now)).toBe('Tomorrow');
  });

  it('uses the Indian calendar day, not UTC: 2 AM IST on the 5th is still "Tomorrow"', () => {
    // 2027-03-05T02:00 IST is 2027-03-04T20:30 UTC.
    expect(startsIn(ist('2027-03-05T02:00:00'), now)).toBe('Tomorrow');
  });

  it('counts calendar days for the next few weeks', () => {
    expect(startsIn(ist('2027-03-07T09:00:00'), now)).toBe('In 3 days');
    expect(startsIn(ist('2027-03-31T09:00:00'), now)).toBe('In 27 days');
  });

  it('stays quiet for events more than a month away', () => {
    expect(startsIn(ist('2027-06-01T09:00:00'), now)).toBe('');
  });
});
