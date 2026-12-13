import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import Alert from '../components/Alert';
import TicketsDialog from '../components/TicketsDialog';
import { capitalise, formatDateTime, formatRevenue } from '../lib/format';

/** The admin's record of events that have already started. */
export default function HistoryPage() {
  const { api } = useAuth();
  const [events, setEvents] = useState(null);
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState(null);

  useEffect(() => {
    api('/events/history')
      .then((data) => setEvents(data.events))
      .catch((failure) => setError(failure.message));
  }, [api]);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Event history</h1>
      <Alert>{error}</Alert>
      {events === null && !error && <p className="text-slate-500">Loading history…</p>}
      {events?.length === 0 && <p className="text-slate-500">No past events yet.</p>}
      {events?.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
              <tr>
                {['Event', 'Date', 'Venue', 'Seats sold', 'Revenue', ''].map((heading, index) => (
                  <th key={index} className="px-4 py-3">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((event) => (
                <tr key={event.id}>
                  <td className="px-4 py-3">
                    <span className="font-semibold">{event.name}</span>
                    <span className="block text-xs text-slate-500">
                      {capitalise(event.category)} · {event.code}
                    </span>
                  </td>
                  <td className="px-4">{formatDateTime(event.startsAt)}</td>
                  <td className="px-4">{event.venue}</td>
                  <td className="px-4 font-semibold">
                    {event.seatsSold} of {event.totalSeats}
                  </td>
                  <td className="px-4 font-semibold">{formatRevenue(event.revenue)}</td>
                  <td className="px-4 text-right">
                    <button className="btn-secondary" onClick={() => setViewing(event)}>
                      View tickets
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {viewing && <TicketsDialog event={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
