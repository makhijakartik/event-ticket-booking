import { capitalise, formatDateTime, formatMoney, plural } from '../lib/format';

const STRIPES = {
  concert: 'bg-rose-500',
  conference: 'bg-sky-500',
  sports: 'bg-emerald-500',
  theatre: 'bg-violet-500',
  other: 'bg-amber-500',
};
const FEW_SEATS = 10;

/**
 * One event. Without "onBook" there is no booking button (admins).
 * "children" holds extra actions, such as the admin buttons.
 */
export default function EventCard({ event, onBook, children }) {
  const started = new Date(event.startsAt) <= new Date();
  const soldOut = event.seatsAvailable === 0;
  const few = !soldOut && event.seatsAvailable <= FEW_SEATS;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
      <div className={`h-1.5 ${STRIPES[event.category]}`} />
      <div className="flex flex-1 flex-col gap-2 p-5">
        <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
          {capitalise(event.category)} · {event.code}
        </p>
        <h2 className="text-lg leading-tight font-bold">{event.name}</h2>
        <p className="text-sm text-slate-600">{event.venue}</p>
        <p className="text-sm text-slate-600">{formatDateTime(event.startsAt)}</p>
        {event.tiers && (
          <p className="text-xs text-slate-500">
            {event.tiers.map((tier) => `${tier.name} ${formatMoney(tier.price)}`).join(' · ')}
          </p>
        )}
        <div className="mt-auto flex items-end justify-between pt-3">
          <p className="text-xl font-black">{`${event.tiers ? 'from ' : ''}${formatMoney(event.price)}`}</p>
          <p className={`text-sm ${few ? 'font-semibold text-amber-700' : 'text-slate-500'}`}>
            {soldOut ? 'No seats left' : `${few ? 'Only ' : ''}${plural(event.seatsAvailable, 'seat')} left`}
          </p>
        </div>
        {onBook && (
          <button className="btn-primary w-full" disabled={soldOut || started} onClick={() => onBook(event)}>
            {started ? 'Started' : soldOut ? 'Sold out' : event.seatingType === 'seatmap' ? 'Choose seats' : 'Book'}
          </button>
        )}
        {children}
      </div>
    </article>
  );
}
