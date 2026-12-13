/**
 * Starts the app and reports failures. Express 5 passes listen errors
 * to the callback, so ignoring them would look like a successful start.
 */
function listen(app, port) {
  return new Promise((resolve, reject) => {
    const server = app.listen(port, (error) => (error ? reject(error) : resolve(server)));
  });
}

module.exports = { listen };
