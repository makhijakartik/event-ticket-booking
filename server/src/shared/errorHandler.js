const { AppError } = require('./errors');

/** Turns every thrown error into a JSON response. */
// Express recognises error handlers by their four parameters.
// eslint-disable-next-line no-unused-vars
function errorHandler(error, req, res, next) {
  if (error instanceof AppError) {
    return res.status(error.status).json({ error: error.message });
  }
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON' });
  }
  console.error(error);
  return res.status(500).json({ error: 'Something went wrong' });
}

module.exports = { errorHandler };
