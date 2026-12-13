import { capitalise, formatDateTime, formatMoney, plural } from '../lib/format';
import EventArt from './EventArt';
import Icon from './Icon';

const FEW_SEATS = 10;

/**
 * One event, drawn like a ticket. Without "onBook" there is no booking button
 * (admins). "children" holds extra actions, such as the admin buttons.
 */
export default function EventCard({ event, onBook, onDetails, children }) {
  const date = new Date(event.startsAt);
  const started = date <= new Date();
  const soldOut = event.seatsAvailable === 0;
  const few = !soldOut && event.seatsAvailable <= FEW_SEATS;
  const status = soldOut
    ? 'bg-slate-100 text-slate-500'
    : few
      ? 'bg-amber-100 text-amber-800'
      : 'bg-emerald-50 text-emerald-700';

  return (
    <article className="card group flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_45px_-18px_rgba(90,30,160,0.35)]">
      <div className="relative overflow-hidden">
        <EventArt event={event} className="h-44 transition duration-500 group-hover:scale-105" />
        <p className="absolute top-3 left-3 rounded-2xl bg-white/95 px-3 py-1.5 text-center leading-none shadow-md">
          <span className="block text-[10px] font-bold tracking-widest text-fuchsia-600 uppercase">
            {date.toLocaleString('en-IN', { month: 'short' })}
          </span>
          <span className="font-display text-xl font-extrabold text-ink">{date.getDate()}</span>
        </p>
        <p className="absolute top-3 right-3 flex items-center gap-1.5 rounded-full bg-ink/70 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
          <Icon name={event.category} className="h-3.5 w-3.5" />
          {capitalise(event.category)}
        </p>
      </div>

      <div className="flex flex-1 flex-col gap-2 px-5 pt-4">
        <p className="text-[11px] font-bold tracking-widest text-violet-500 uppercase">{event.code}</p>
        <h2 className="text-xl leading-tight font-bold text-ink">{event.name}</h2>
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <Icon name="pin" className="h-4 w-4 text-fuchsia-500" />
          {event.venue}
        </p>
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <Icon name="clock" className="h-4 w-4 text-fuchsia-500" />
          {formatDateTime(event.startsAt)}
        </p>
        {event.description && <p className="line-clamp-2 text-sm text-slate-500">{event.description}</p>}
        {event.tiers && (
          <p className="text-xs text-slate-500">
            {event.tiers.map((tier) => `${tier.name} ${formatMoney(tier.price)}`).join(' · ')}
          </p>
        )}
      </div>

      {/* The perforated line of a ticket stub. */}
      <div className="relative mt-4 border-t-2 border-dashed border-slate-200">
        <span className="absolute -top-2.5 -left-2.5 h-5 w-5 rounded-full bg-[#f6f4fb]" />
        <span className="absolute -top-2.5 -right-2.5 h-5 w-5 rounded-full bg-[#f6f4fb]" />
      </div>

      <div className="space-y-3 px-5 pt-4 pb-5">
        <div className="flex items-center justify-between gap-2">
          <p className="font-display text-2xl font-extrabold text-ink">
            {`${event.tiers ? 'from ' : ''}${formatMoney(event.price)}`}
          </p>
          <p className={`rounded-full px-3 py-1 text-xs font-bold ${status}`}>
            {soldOut ? 'No seats left' : `${few ? 'Only ' : ''}${plural(event.seatsAvailable, 'seat')} left`}
          </p>
        </div>
        <div className="flex gap-2">
          {onBook && (
            <button className="btn-primary flex-1" disabled={soldOut || started} onClick={() => onBook(event)}>
              {started ? 'Started' : soldOut ? 'Sold out' : event.seatingType === 'seatmap' ? 'Choose seats' : 'Book'}
            </button>
          )}
          <button
            className={`btn-secondary ${onBook ? '' : 'flex-1'}`}
            aria-label="View details"
            onClick={() => onDetails(event)}
          >
            Details
          </button>
        </div>
        {children}
      </div>
    </article>
  );
}
