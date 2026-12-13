import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { capitalise } from '../lib/format';
import Alert from './Alert';
import Modal from './Modal';

/** The admin's list of every ticket issued for one event. */
export default function TicketsDialog({ event, onClose }) {
  const { api } = useAuth();
  const [tickets, setTickets] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/events/${event.id}/tickets`)
      .then((data) => setTickets(data.tickets))
      .catch((failure) => setError(failure.message));
  }, [api, event.id]);

  return (
    <Modal title={`Tickets for ${event.name}`} onClose={onClose} wide>
      <Alert>{error}</Alert>
      {tickets === null && !error && <p className="text-slate-500">Loading tickets…</p>}
      {tickets?.length === 0 && <p className="text-slate-500">No tickets booked yet.</p>}
      {tickets?.length > 0 && (
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="sticky top-0 bg-white text-xs text-slate-500 uppercase">
              <tr>
                {['Ticket ID', 'User ID', 'Booked by', 'Tier / seat', 'Status'].map((heading) => (
                  <th key={heading} className="py-2 pr-4">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tickets.map((ticket) => (
                <tr key={ticket.ticketId}>
                  <td className="py-2 pr-4 font-mono text-xs">{ticket.ticketId}</td>
                  <td className="pr-4">#{ticket.userId}</td>
                  <td className="pr-4">
                    {ticket.userName}
                    <span className="block text-xs text-slate-500">{ticket.userEmail}</span>
                  </td>
                  <td className="pr-4">{ticket.seat ?? ticket.tierName ?? 'General'}</td>
                  <td className={ticket.status === 'cancelled' ? 'text-slate-400' : 'text-emerald-700'}>
                    {capitalise(ticket.status)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-4 flex justify-end">
        <button className="btn-secondary" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}
