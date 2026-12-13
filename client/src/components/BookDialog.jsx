import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { formatDateTime, formatMoney, plural } from '../lib/format';
import { newKey } from '../lib/idempotencyKey';
import Alert from './Alert';
import AlreadyBooked from './AlreadyBooked';
import BookingFooter from './BookingFooter';
import Checkout from './Checkout';
import Field from './Field';
import Modal from './Modal';

/** General and tiered events: choose a tier (if any) and a ticket count. */
export default function BookDialog({ event, onClose, onBooked }) {
  const { api } = useAuth();
  const tiered = event.seatingType === 'tiered';
  const [tickets, setTickets] = useState('1');
  const [tierId, setTierId] = useState(() => event.tiers?.find((t) => t.seatsAvailable > 0)?.id);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(newKey);
  // Set once the places are reserved and payment has started.
  const [hold, setHold] = useState(null);
  const count = Number(tickets);
  const tier = tiered ? event.tiers.find((t) => t.id === tierId) : null;
  const price = tier ? tier.price : event.price;

  async function submit(submitEvent) {
    submitEvent.preventDefault();
    setError('');
    setBusy(true);
    try {
      const reserved = await api(`/events/${event.id}/hold`, {
        method: 'POST',
        body: { tickets: count, ...(tiered && { tierId }) },
        headers: { 'Idempotency-Key': key },
      });
      setHold(reserved.hold);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  if (hold) {
    return (
      <Checkout
        hold={hold}
        event={event}
        onPaid={() => onBooked(`Booked ${plural(count, 'ticket')} for ${event.name}.`)}
        onClose={onClose}
        onRetry={() => {
          setHold(null);
          setBusy(false);
          setKey(newKey());
        }}
      />
    );
  }

  return (
    <Modal title={`Book ${event.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">
          {event.venue} · {formatDateTime(event.startsAt)}
        </p>
        <AlreadyBooked eventId={event.id} />
        <Alert>{error}</Alert>
        {tiered && (
          <Field
            label="Tier"
            as="select"
            value={tierId}
            onChange={(change) => {
              setTierId(Number(change.target.value));
              setKey(newKey());
            }}
          >
            {event.tiers.map((option) => (
              <option key={option.id} value={option.id} disabled={option.seatsAvailable === 0}>
                {option.name} · {formatMoney(option.price)} ·{' '}
                {option.seatsAvailable === 0 ? 'sold out' : `${option.seatsAvailable} left`}
              </option>
            ))}
          </Field>
        )}
        <Field
          label="Tickets"
          type="number"
          min="1"
          max={tier ? tier.seatsAvailable : event.seatsAvailable}
          step="1"
          required
          value={tickets}
          onChange={(change) => {
            setTickets(change.target.value);
            setKey(newKey());
          }}
        />
        <BookingFooter total={count > 0 ? count * price : null} busy={busy} onClose={onClose} />
      </form>
    </Modal>
  );
}
