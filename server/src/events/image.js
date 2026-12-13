const { AppError } = require('../shared/errors');

const MAX_BYTES = 1024 * 1024;

// The first bytes of each allowed format. SVG is left out: it can run scripts.
const SIGNATURES = {
  'image/jpeg': (bytes) => bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
  'image/png': (bytes) => bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
  'image/webp': (bytes) =>
    bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP',
};

/** Reads a "data:image/...;base64,..." string and checks it really is that image. */
function parseImage(dataUrl) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/.exec(dataUrl ?? '');
  const data = match && Buffer.from(match[2], 'base64');
  if (!match || !SIGNATURES[match[1]](data)) {
    throw new AppError(400, 'Choose a JPEG, PNG or WebP image');
  }
  if (data.length > MAX_BYTES) throw new AppError(400, 'Image must be smaller than 1 MB');
  return { mimeType: match[1], data };
}

module.exports = { parseImage };
