const base = {
  name: 'Big Night',
  venue: 'City Arena',
  category: 'sports',
  startsAt: '2030-06-01T18:00:00Z',
};

let sequence = 0;
const code = () => `ST${(sequence += 1)}`;

/** Request body for a tiered event: 10 VIP and 20 Regular seats. */
const tiered = (overrides = {}) => ({
  ...base,
  code: code(),
  seatingType: 'tiered',
  tiers: [
    { name: 'VIP', price: 2000, seats: 10 },
    { name: 'Regular', price: 500, seats: 20 },
  ],
  ...overrides,
});

/** Request body for a seat map: Premium 2x2 and Standard 2x3. */
const seatmap = (overrides = {}) => ({
  ...base,
  code: code(),
  seatingType: 'seatmap',
  tiers: [
    { name: 'Premium', price: 800, rows: 2, seatsPerRow: 2 },
    { name: 'Standard', price: 300, rows: 2, seatsPerRow: 3 },
  ],
  ...overrides,
});

module.exports = { tiered, seatmap };
