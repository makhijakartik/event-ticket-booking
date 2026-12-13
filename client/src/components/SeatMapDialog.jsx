import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { formatDateTime, plural } from '../lib/format';
import { newKey } from '../lib/idempotencyKey';
import Alert from './Alert';
import AlreadyBooked from './AlreadyBooked';
import BookingFooter from './BookingFooter';
import Checkout from './Checkout';
import Modal from './Modal';
import SeatGrid from './SeatGrid';

const MAX_SEATS = 20;
// How often the map is refreshed, to show what others are doing.
const REFRESH_MS = 2000;

/** Seat map events: pick exact seats. Nothing is held until Confirm. */
export default function SeatMapDialog({ event, onClose, onBooked }) {
  const { api } = useAuth();
  const [tiers, setTiers] = useState(null);
  const [selected, setSelected] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(newKey);
  // Set once the seats are reserved and payment has started.
  const [hold, setHold] = useState(null);

  const load = useCallback(async () => {
    try {
      setTiers((await api(`/events/${event.id}/seats`)).tiers);
    } catch (failure) {
      setError(failure.message);
    }
  }, [api, event.id]);

  useEffect(() => {
    if (hold) return undefined;
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load, hold]);

  // A seat someone else has just taken cannot stay selected.
  useEffect(() => {
    const free = new Set((tiers ?? []).flatMap((t) => t.seats.filter((s) => s.available).map((s) => s.id)));
    setSelected((current) =>
      current.every((id) => free.has(id)) ? current : current.filter((id) => free.has(id)),
    );
  }, [tiers]);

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
      const reserved = await api(`/events/${event.id}/hold`, {
        method: 'POST',
        body: { seatIds: [...selected].sort((a, b) => a - b) },
        headers: { 'Idempotency-Key': key },
      });
      setHold(reserved.hold);
    } catch (failure) {
      setError(failure.message);
      // Someone else may have taken a seat: show the current map and start again.
      setSelected([]);
      setKey(newKey());
      await load();
      setBusy(false);
    }
  }

  if (hold) {
    return (
      <Checkout
        hold={hold}
        event={event}
        onPaid={() => onBooked(`Booked ${plural(selected.length, 'seat')} for ${event.name}.`)}
        onClose={onClose}
        onRetry={() => {
          setHold(null);
          setSelected([]);
          setBusy(false);
          setKey(newKey());
        }}
      />
    );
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
          Green is free, pink is your choice, amber is being paid for, grey is booked. Up to {MAX_SEATS}{' '}
          seats; Confirm holds them for 60 seconds while you pay.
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
