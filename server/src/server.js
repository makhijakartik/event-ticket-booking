require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { createApp } = require('./app');
const { listen } = require('./listen');

const port = process.env.PORT || 4000;

// Present after "npm run build"; during development Vite serves the web app instead.
const built = path.join(__dirname, '../../client/dist');
const clientDir = fs.existsSync(built) ? built : undefined;

listen(createApp({ clientDir }), port)
  .then(() => console.log(`API listening on port ${port}`))
  .catch((error) => {
    console.error(`Could not start the server: ${error.message}`);
    process.exit(1);
  });
