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
    ...(seatingType !== 'general' && { tiers: event.tiers.map(toPublicTier) }),
  };
}

module.exports = { toPublicEvent, toPaise, toRupees };
