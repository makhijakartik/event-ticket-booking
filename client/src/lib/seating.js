export const SEATING_TYPES = {
  general: 'General admission',
  tiered: 'Tiered (no fixed seats)',
  seatmap: 'Seat map',
};

/** A sensible starting choice for the admin; it can always be changed. */
export const suggestedSeating = (category) =>
  ({ theatre: 'seatmap', sports: 'tiered' })[category] ?? 'general';

export const tierWord = (seatingType) => (seatingType === 'seatmap' ? 'Section' : 'Tier');
