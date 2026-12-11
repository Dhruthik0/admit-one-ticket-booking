import type { Category } from '../types';

/** Each category gets its own ticket colour, used on the ticket's edge and its label. */
export const CATEGORY_STYLE: Record<Category, { label: string; color: string }> = {
  concert: { label: 'Concert', color: '#3a2beb' },
  conference: { label: 'Conference', color: '#0b7f8f' },
  sports: { label: 'Sports', color: '#d9480f' },
  theatre: { label: 'Theatre', color: '#b0225b' },
  comedy: { label: 'Comedy', color: '#a86f00' },
  festival: { label: 'Festival', color: '#138a5e' },
  other: { label: 'Other', color: '#5b6178' },
};
