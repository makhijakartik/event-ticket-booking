import { useState } from 'react';
import { tierWord } from '../lib/seating';
import Field from './Field';

/** The admin's list of tiers or seat map sections for a new event. */
export default function TierFields({ seatingType }) {
  const [rows, setRows] = useState([0]);
  const word = tierWord(seatingType);

  return (
    <fieldset className="space-y-3 sm:col-span-2">
      <legend className="text-sm font-bold">{word}s</legend>
      {rows.map((id, index) => {
        const label = `${word} ${index + 1}`;
        return (
          <div key={id} data-tier className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 p-3">
            <Field label={`${label} name`} name="tierName" required maxLength="50" />
            <Field label={`${label} price (₹)`} name="tierPrice" type="number" min="0" step="0.01" required />
            {seatingType === 'seatmap' ? (
              <>
                <Field label={`${label} rows`} name="tierRows" type="number" min="1" max="26" required />
                <Field label={`${label} seats per row`} name="tierPerRow" type="number" min="1" max="40" required />
              </>
            ) : (
              <Field label={`${label} seats`} name="tierSeats" type="number" min="1" step="1" required />
            )}
            {rows.length > 1 && (
              <button
                type="button"
                className="btn-secondary col-span-2"
                onClick={() => setRows(rows.filter((other) => other !== id))}
              >
                Remove {label}
              </button>
            )}
          </div>
        );
      })}
      {rows.length < 10 && (
        <button type="button" className="btn-secondary" onClick={() => setRows([...rows, rows.at(-1) + 1])}>
          Add {word.toLowerCase()}
        </button>
      )}
    </fieldset>
  );
}
