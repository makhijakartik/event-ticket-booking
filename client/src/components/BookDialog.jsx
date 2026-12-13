import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { formatDateTime, formatMoney, plural } from '../lib/format';
import Alert from './Alert';
import Field from './Field';
import Modal from './Modal';

const newKey = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;

/** Choose a ticket count, see the total, confirm. */
export default function BookDialog({ event, onClose, onBooked }) {
  const { api } = useAuth();
  const [tickets, setTickets] = useState('1');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // One key per opened box: retries and double clicks cannot book twice.
  const [key, setKey] = useState(newKey);
  const count = Number(tickets);

  async function submit(submitEvent) {
    submitEvent.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api(`/events/${event.id}/book`, {
        method: 'POST',
        body: { tickets: count },
        headers: { 'Idempotency-Key': key },
      });
      onBooked(`Booked ${plural(count, 'ticket')} for ${event.name}.`);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return (
    <Modal title={`Book ${event.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">
          {event.venue} · {formatDateTime(event.startsAt)}
        </p>
        <Alert>{error}</Alert>
        <Field
          label="Tickets"
          type="number"
          min="1"
          max={event.seatsAvailable}
          step="1"
          required
          value={tickets}
          onChange={(change) => {
            setTickets(change.target.value);
            setKey(newKey());
          }}
        />
        <p className="flex justify-between border-t border-slate-200 pt-3 text-lg font-bold">
          <span>Total</span>
          <span>{count > 0 ? formatMoney(count * event.price) : '—'}</span>
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Close
          </button>
          <button className="btn-primary" disabled={busy}>
            {busy ? 'Booking…' : 'Confirm booking'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
