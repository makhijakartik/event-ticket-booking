const { AppError } = require('./errors');

/** Reads a numeric route id; anything else cannot exist, so it is a 404. */
function parseId(value, label) {
  if (!/^[1-9]\d{0,8}$/.test(value)) throw new AppError(404, `${label} not found`);
  return Number(value);
}

module.exports = { parseId };
