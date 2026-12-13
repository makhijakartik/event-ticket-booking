const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const dateTime = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export const formatMoney = (rupees) => (rupees === 0 ? 'Free' : money.format(rupees));
export const formatRevenue = (rupees) => money.format(rupees);
export const formatDateTime = (value) => dateTime.format(new Date(value));
export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'other'];
export const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1);
