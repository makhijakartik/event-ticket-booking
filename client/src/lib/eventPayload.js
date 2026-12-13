/**
 * Turns the event form into the API request body.
 *
 * @param {FormData} form
 * @param {object} [event] the event being edited, if any
 */
export function toEventPayload(form, event) {
  const text = (name) => form.get(name);
  const data = {
    code: text('code'),
    name: text('name'),
    venue: text('venue'),
    category: text('category'),
    startsAt: new Date(text('startsAt')).toISOString(),
  };
  const description = text('description').trim();
  // Sent when editing even if empty, which removes the old text.
  if (description || event) data.description = description;

  const seatingType = event ? event.seatingType ?? 'general' : text('seatingType');
  if (!event) data.seatingType = seatingType;

  if (seatingType === 'general') {
    data.price = Number(text('price'));
    if (!event) data.seatsAvailable = Number(text('seatsAvailable'));
  } else if (event) {
    data.tiers = event.tiers.map((tier) => ({ id: tier.id, price: Number(text(`price-${tier.id}`)) }));
  } else {
    const column = (name) => form.getAll(name);
    data.tiers = column('tierName').map((name, i) => ({
      name,
      price: Number(column('tierPrice')[i]),
      ...(seatingType === 'seatmap'
        ? { rows: Number(column('tierRows')[i]), seatsPerRow: Number(column('tierPerRow')[i]) }
        : { seats: Number(column('tierSeats')[i]) }),
    }));
  }
  return data;
}
