const bcrypt = require('bcryptjs');

const HASH_ROUNDS = 10;

/** The one place that decides how passwords are hashed. */
const hashPassword = (password) => bcrypt.hash(password, HASH_ROUNDS);

module.exports = { hashPassword, HASH_ROUNDS };
