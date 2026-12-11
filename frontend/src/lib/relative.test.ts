import { startsIn } from './relative';

// Thursday 4 March 2027, 10:00 local time.
const now = new Date(2027, 2, 4, 10, 0);
const at = (day: number, hour: number) => new Date(2027, 2, day, hour, 0).toISOString();

describe('startsIn', () => {
  it('says "Started" once the start time has passed', () => {
    expect(startsIn(at(4, 9), now)).toBe('Started');
  });

  it('says "Today" for a daytime start later today and "Tonight" from 5 PM', () => {
    expect(startsIn(at(4, 14), now)).toBe('Today');
    expect(startsIn(at(4, 19), now)).toBe('Tonight');
  });

  it('says "Tomorrow" for the next calendar day, even if under 24 hours away', () => {
    expect(startsIn(at(5, 8), now)).toBe('Tomorrow');
  });

  it('counts calendar days for the next few weeks', () => {
    expect(startsIn(at(7, 9), now)).toBe('In 3 days');
    expect(startsIn(at(31, 9), now)).toBe('In 27 days');
  });

  it('stays quiet for events more than a month away', () => {
    expect(startsIn(new Date(2027, 5, 1).toISOString(), now)).toBe('');
  });
});
