require('dotenv').config();
const { createApp } = require('./app');
const { listen } = require('./listen');

const port = process.env.PORT || 4000;

listen(createApp(), port)
  .then(() => console.log(`API listening on port ${port}`))
  .catch((error) => {
    console.error(`Could not start the server: ${error.message}`);
    process.exit(1);
  });
