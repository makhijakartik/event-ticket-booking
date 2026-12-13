const toRupees = (paise) => paise / 100;
const toPaise = (rupees) => Math.round(rupees * 100);

const toPublicTier = ({ id, name, pricePaise, seatsAvailable }) => ({
  id,
  name,
  price: toRupees(pricePaise),
  seatsAvailable,
});

/** Converts between the database form of an event and the API form. */
function toPublicEvent(event) {
  const { id, code, name, venue, category, startsAt, pricePaise, seatsAvailable } = event;
  const seatingType = event.seatingType.toLowerCase();
  const { description, image } = event;
  return {
    id,
    code,
    name,
    venue,
    category,
    startsAt,
    price: toRupees(pricePaise),
    seatsAvailable,
    seatingType,
    ...(description && { description }),
    // The number changes with the picture, so browsers fetch a replaced one.
    ...(image && { imageUrl: `/api/events/${id}/image?v=${image.updatedAt.getTime()}` }),
    ...(seatingType !== 'general' && { tiers: event.tiers.map(toPublicTier) }),
  };
}

module.exports = { toPublicEvent, toPaise, toRupees };
