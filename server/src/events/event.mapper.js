/** Converts between the database form of an event and the API form. */
const toPublicEvent = ({ id, code, name, venue, category, startsAt, pricePaise, seatsAvailable }) => ({
  id,
  code,
  name,
  venue,
  category,
  startsAt,
  price: pricePaise / 100,
  seatsAvailable,
});

const toPaise = (rupees) => Math.round(rupees * 100);

/** Replaces the API's "price" with the stored "pricePaise", if present. */
const toEventData = ({ price, ...rest }) =>
  price === undefined ? rest : { ...rest, pricePaise: toPaise(price) };

module.exports = { toPublicEvent, toEventData, toPaise };
