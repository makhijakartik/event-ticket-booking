import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { formatDateTime, plural } from '../lib/format';
import { newKey } from '../lib/idempotencyKey';
import Alert from './Alert';
import AlreadyBooked from './AlreadyBooked';
import BookingFooter from './BookingFooter';
import Modal from './Modal';
import SeatGrid from './SeatGrid';

const MAX_SEATS = 20;

/** Seat map events: pick exact seats. Nothing is held until Confirm. */
export default function SeatMapDialog({ event, onClose, onBooked }) {
  const { api } = useAuth();
  const [tiers, setTiers] = useState(null);
  const [selected, setSelected] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(newKey);

  const load = useCallback(async () => {
    try {
      setTiers((await api(`/events/${event.id}/seats`)).tiers);
    } catch (failure) {
      setError(failure.message);
    }
  }, [api, event.id]);

  useEffect(() => {
    load();
  }, [load]);

  function toggle(id) {
    setKey(newKey());
    setSelected((current) =>
      current.includes(id)
        ? current.filter((other) => other !== id)
        : current.length < MAX_SEATS
          ? [...current, id]
          : current,
    );
  }

  const total = (tiers ?? []).reduce(
    (sum, tier) => sum + tier.price * tier.seats.filter((seat) => selected.includes(seat.id)).length,
    0,
  );

  async function submit(submitEvent) {
    submitEvent.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api(`/events/${event.id}/book`, {
        method: 'POST',
        body: { seatIds: [...selected].sort((a, b) => a - b) },
        headers: { 'Idempotency-Key': key },
      });
      onBooked(`Booked ${plural(selected.length, 'seat')} for ${event.name}.`);
    } catch (failure) {
      setError(failure.message);
      // Someone else may have taken a seat: show the current map and start again.
      setSelected([]);
      setKey(newKey());
      await load();
      setBusy(false);
    }
  }

  return (
    <Modal title={`Book ${event.name}`} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">
          {event.venue} · {formatDateTime(event.startsAt)}
        </p>
        <AlreadyBooked eventId={event.id} />
        <Alert>{error}</Alert>
        <p className="rounded-lg bg-slate-800 py-1 text-center text-xs tracking-widest text-slate-300 uppercase">
          Stage / Field
        </p>
        {tiers === null && !error && <p className="text-slate-500">Loading seats…</p>}
        {tiers?.map((tier) => (
          <SeatGrid key={tier.id} tier={tier} selected={selected} onToggle={toggle} />
        ))}
        <p className="text-xs text-slate-500">
          Green is free, red is your choice, grey is booked. Up to {MAX_SEATS} seats; they are yours only
          after you confirm.
        </p>
        <BookingFooter
          total={selected.length ? total : null}
          busy={busy}
          disabled={selected.length === 0}
          onClose={onClose}
        />
      </form>
    </Modal>
  );
}
