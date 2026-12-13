import { formatDateTime, formatMoney, plural } from '../lib/format';
import EventArt from './EventArt';
import Icon from './Icon';
import Modal from './Modal';

/** Everything about one event: picture, description and prices. */
export default function DetailsDialog({ event, onClose, onBook }) {
  const unavailable = event.seatsAvailable === 0 || new Date(event.startsAt) <= new Date();

  return (
    <Modal title={event.name} onClose={onClose} wide>
      <div className="space-y-4">
        <EventArt event={event} className="max-h-96 min-h-56 rounded-2xl" />
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
          <p className="flex items-center gap-2">
            <Icon name="pin" className="h-4 w-4 text-fuchsia-500" />
            {event.venue}
          </p>
          <p className="flex items-center gap-2">
            <Icon name="clock" className="h-4 w-4 text-fuchsia-500" />
            {formatDateTime(event.startsAt)}
          </p>
          <p className="flex items-center gap-2">
            <Icon name="ticket" className="h-4 w-4 text-fuchsia-500" />
            {plural(event.seatsAvailable, 'seat')} left
          </p>
        </div>
        <p className="leading-relaxed whitespace-pre-line text-slate-700">
          {event.description ?? 'No description has been added for this event yet.'}
        </p>
        {event.tiers && (
          <ul className="flex flex-wrap gap-2">
            {event.tiers.map((tier) => (
              <li key={tier.id} className="rounded-full bg-violet-50 px-4 py-1.5 text-sm font-semibold text-violet-800">
                {tier.name} · {formatMoney(tier.price)}
              </li>
            ))}
          </ul>
        )}
        <div className="flex justify-end gap-2">
          <button className="btn-secondary" onClick={onClose}>
            Close
          </button>
          {onBook && (
            <button className="btn-primary" disabled={unavailable} onClick={() => onBook(event)}>
              Book tickets
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
