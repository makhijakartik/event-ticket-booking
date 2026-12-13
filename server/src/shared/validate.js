const { AppError } = require('./errors');

/**
 * Checks input against a zod schema. Unknown fields are dropped,
 * so clients cannot set columns such as "role".
 *
 * @throws {AppError} 400 with the first validation message
 */
function validate(schema, input) {
  const result = schema.safeParse(input ?? {});
  if (!result.success) throw new AppError(400, result.error.issues[0].message);
  return result.data;
}

module.exports = { validate };
