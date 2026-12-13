import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import Alert from '../components/Alert';
import Icon from '../components/Icon';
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
    <div className="space-y-6">
      <section className="stage rounded-[2rem] px-6 py-8 sm:px-10">
        <h1 className="text-4xl font-extrabold">My Bookings</h1>
        <p className="mt-1 text-slate-300">Your tickets, all in one place.</p>
      </section>
      <Alert>{error}</Alert>
      {bookings === null && <p className="text-slate-500">Loading bookings…</p>}
      {bookings?.length === 0 && !error && (
        <div className="card grid place-items-center gap-3 py-16 text-slate-500">
          <Icon name="ticket" className="h-10 w-10 text-violet-300" />
          <p>You have no bookings yet.</p>
        </div>
      )}
      <ul className="space-y-4">
        {bookings?.map((booking) => {
          const cancelled = booking.status === 'cancelled';
          const date = new Date(booking.event.startsAt);
          return (
            <li key={booking.id} className={`card flex flex-col overflow-hidden sm:flex-row ${cancelled ? 'opacity-60' : ''}`}>
              <div className={`flex items-center justify-center gap-2 px-6 py-3 text-white sm:w-28 sm:flex-col sm:gap-0 ${cancelled ? 'bg-slate-400' : 'bg-gradient-to-br from-violet-600 via-fuchsia-600 to-orange-500'}`}>
                <span className="text-xs font-bold tracking-widest uppercase">
                  {date.toLocaleString('en-IN', { month: 'short' })}
                </span>
                <span className="font-display text-4xl font-extrabold">{date.getDate()}</span>
              </div>
              <div className="flex-1 p-5">
                <h2 className="text-xl font-bold text-ink">{booking.event.name}</h2>
                <p className="text-sm text-slate-600">
                  {booking.event.venue} · {formatDateTime(booking.event.startsAt)}
                </p>
                <p className="text-sm text-slate-500">
                  {plural(booking.tickets, 'ticket')}
                  {booking.tierName && ` · ${booking.tierName}`}
                  {booking.seats && ` · ${booking.seats.join(', ')}`} · Booked{' '}
                  {formatDateTime(booking.bookedAt)}
                </p>
                <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Ticket IDs">
                  {booking.ticketIds?.map((id) => (
                    <li key={id} className="rounded-full border border-dashed border-violet-300 bg-violet-50 px-3 py-0.5 font-mono text-xs text-violet-900">
                      {id}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex items-center justify-between gap-3 border-t-2 border-dashed border-slate-200 p-5 sm:flex-col sm:justify-center sm:border-t-0 sm:border-l-2">
                <p className="font-display text-2xl font-extrabold text-ink">{formatMoney(booking.totalPrice)}</p>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${cancelled ? 'bg-slate-200 text-slate-600' : 'bg-emerald-100 text-emerald-800'}`}>
                  {capitalise(booking.status)}
                </span>
                {booking.cancellable && (
                  <button className="btn-secondary" disabled={busyId === booking.id} onClick={() => cancel(booking)}>
                    Cancel booking
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
