import { formatMoney } from './format';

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
