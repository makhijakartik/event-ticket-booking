import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import Alert from '../components/Alert';
import { capitalise, formatDateTime, formatMoney, plural } from '../lib/format';

export default function BookingsPage() {
  const { api } = useAuth();
  const [bookings, setBookings] = useState(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      setBookings((await api('/bookings/me')).bookings);
    } catch (failure) {
      setBookings([]);
      setError(failure.message);
    }
  }, [api]);

  useEffect(() => {
    load();
  }, [load]);

  async function cancel(booking) {
    if (!window.confirm(`Cancel your booking for ${booking.event.name}?`)) return;
    setError('');
    setBusyId(booking.id);
    try {
      await api(`/bookings/${booking.id}/cancel`, { method: 'POST' });
    } catch (failure) {
      setError(failure.message);
    }
    await load();
    setBusyId(null);
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">My Bookings</h1>
      <Alert>{error}</Alert>
      {bookings === null && <p className="text-slate-500">Loading bookings…</p>}
      {bookings?.length === 0 && !error && <p className="text-slate-500">You have no bookings yet.</p>}
      <ul className="space-y-3">
        {bookings?.map((booking) => {
          const cancelled = booking.status === 'cancelled';
          return (
            <li
              key={booking.id}
              className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center"
            >
              <div className="flex-1">
                <h2 className="text-lg font-bold">{booking.event.name}</h2>
                <p className="text-sm text-slate-600">
                  {booking.event.venue} · {formatDateTime(booking.event.startsAt)}
                </p>
                <p className="text-sm text-slate-500">
                  {plural(booking.tickets, 'ticket')}
                  {booking.tierName && ` · ${booking.tierName}`}
                  {booking.seats && ` · ${booking.seats.join(', ')}`} · Booked{' '}
                  {formatDateTime(booking.bookedAt)}
                </p>
                <ul className="mt-2 flex flex-wrap gap-1" aria-label="Ticket IDs">
                  {booking.ticketIds?.map((id) => (
                    <li key={id} className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">
                      {id}
                    </li>
                  ))}
                </ul>
              </div>
              <p className="text-lg font-black">{formatMoney(booking.totalPrice)}</p>
              <span
                className={`self-start rounded-full px-3 py-1 text-xs font-semibold sm:self-center ${
                  cancelled ? 'bg-slate-200 text-slate-600' : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {capitalise(booking.status)}
              </span>
              {booking.cancellable && (
                <button className="btn-secondary" disabled={busyId === booking.id} onClick={() => cancel(booking)}>
                  Cancel booking
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
