const MAX_ROWS = 26;
const MAX_SEATS_PER_ROW = 40;

/** Row 1 seat 3 is "A3". */
const seatLabel = ({ row, number }) => `${String.fromCharCode(64 + row)}${number}`;

/** Seat records for a block of rows, starting after "firstRow - 1". */
const seatRows = (firstRow, rows, seatsPerRow) =>
  Array.from({ length: rows * seatsPerRow }, (_, index) => ({
    row: firstRow + Math.floor(index / seatsPerRow),
    number: (index % seatsPerRow) + 1,
  }));

module.exports = { seatLabel, seatRows, MAX_ROWS, MAX_SEATS_PER_ROW };
