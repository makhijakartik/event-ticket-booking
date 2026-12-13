import { formatMoney } from '../lib/format';

/** One section of the seat map, drawn row by row. */
export default function SeatGrid({ tier, selected, onToggle }) {
  const rows = Object.values(Object.groupBy(tier.seats, (seat) => seat.row));

  return (
    <section>
      <h3 className="mb-2 text-sm font-bold">
        {tier.name} <span className="font-normal text-slate-500">· {formatMoney(tier.price)}</span>
      </h3>
      <div className="overflow-x-auto pb-1">
        <div className="mx-auto w-max space-y-1">
          {rows.map((seats) => (
            <div key={seats[0].row} className="flex gap-1">
              {seats.map((seat) => {
                const chosen = selected.includes(seat.id);
                const state = seat.held ? 'held' : 'booked';
                const look = !seat.available
                  ? seat.held
                    ? 'cursor-not-allowed bg-amber-300 text-amber-900'
                    : 'cursor-not-allowed bg-slate-300 text-slate-500'
                  : chosen
                    ? 'cursor-pointer bg-fuchsia-600 text-white'
                    : 'cursor-pointer border border-emerald-500 text-emerald-700 hover:bg-emerald-50';
                return (
                  <button
                    key={seat.id}
                    type="button"
                    disabled={!seat.available}
                    aria-pressed={chosen}
                    aria-label={`${tier.name} ${seat.label}${seat.available ? '' : `, ${state}`}`}
                    className={`h-8 w-8 rounded-md text-[10px] font-semibold ${look}`}
                    onClick={() => onToggle(seat.id)}
                  >
                    {seat.label}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
