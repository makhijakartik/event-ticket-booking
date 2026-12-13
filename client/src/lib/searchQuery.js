/**
 * Turns the filter form into the search query. Dates are sent as the
 * start and end of that day in the user's own time zone.
 */
export function toSearchQuery(form) {
  const params = new URLSearchParams();
  for (const [key, raw] of Object.entries(form)) {
    const value = raw.trim();
    if (!value) continue;
    if (key === 'from') params.set(key, new Date(`${value}T00:00:00`).toISOString());
    else if (key === 'to') params.set(key, new Date(`${value}T23:59:59.999`).toISOString());
    else params.set(key, value);
  }
  return params.toString();
}
