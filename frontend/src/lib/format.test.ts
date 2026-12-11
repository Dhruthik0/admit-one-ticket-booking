import { dateParts, formatDateTime, formatMoney } from './format';

describe('formatMoney', () => {
  it('shows rupees without paise for whole amounts', () => {
    expect(formatMoney(1499)).toBe('₹1,499');
  });

  it('keeps two decimal places when there are paise', () => {
    expect(formatMoney(72.5)).toBe('₹72.50');
  });

  it('groups digits the Indian way (lakhs and crores)', () => {
    expect(formatMoney(150000)).toBe('₹1,50,000');
    expect(formatMoney(12500000)).toBe('₹1,25,00,000');
  });
});

describe('formatDateTime', () => {
  it('shows Indian-style dates in IST with the zone labelled', () => {
    expect(formatDateTime('2027-12-14T15:30:00Z')).toBe('Tue, 14 Dec, 9:00 pm IST');
  });
});

describe('dateParts', () => {
  it('uses the IST calendar day for the ticket date block', () => {
    // 20:00 UTC on the 14th is already 1:30 AM on the 15th in India.
    expect(dateParts('2027-12-14T20:00:00Z')).toEqual({ day: '15', month: 'Dec', weekday: 'Wed', time: '1:30 am' });
  });
});
