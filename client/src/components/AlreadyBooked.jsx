import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { plural } from '../lib/format';

/** Reminds the user of tickets they already hold. It never blocks booking more. */
export default function AlreadyBooked({ eventId }) {
  const { api } = useAuth();
  const [held, setHeld] = useState([]);

  useEffect(() => {
    api('/bookings/me')
      .then(({ bookings }) =>
        setHeld(bookings.filter((b) => b.event.id === eventId && b.status === 'confirmed')),
      )
      // Only a reminder: if it cannot be loaded, booking carries on without it.
      .catch(() => {});
  }, [api, eventId]);

  if (held.length === 0) return null;
  const count = held.reduce((total, booking) => total + booking.tickets, 0);
  const places = held.flatMap((booking) => booking.seats ?? booking.tierName ?? []);

  return (
    <p role="note" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
      You already have {plural(count, 'ticket')} for this event
      {places.length > 0 && ` (${[...new Set(places)].join(', ')})`}. You can still book more.
    </p>
  );
}
