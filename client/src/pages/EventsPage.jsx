import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import AddSeatsDialog from '../components/AddSeatsDialog';
import Alert from '../components/Alert';
import BookDialog from '../components/BookDialog';
import EventCard from '../components/EventCard';
import EventForm from '../components/EventForm';
import SearchFilters from '../components/SearchFilters';
import SeatMapDialog from '../components/SeatMapDialog';
import TicketsDialog from '../components/TicketsDialog';
import { toSearchQuery } from '../lib/searchQuery';
import { useEvents } from './useEvents';

/** Seat maps need their own dialog; the other types share one. */
const Booking = (props) =>
  props.event.seatingType === 'seatmap' ? <SeatMapDialog {...props} /> : <BookDialog {...props} />;

export default function EventsPage() {
  const [query, setQuery] = useState('');
  const { events, error, reload } = useEvents(query);
  const { api, isAdmin } = useAuth();
  // The open dialog, if any: { type: 'book' | 'form' | 'seats', event }.
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  function open(type, event) {
    setNotice('');
    setActionError('');
    setDialog({ type, event });
  }
  const close = () => {
    setDialog(null);
    reload();
  };

  function done(message) {
    close();
    setNotice(message);
    reload();
  }

  async function remove(event) {
    if (!window.confirm(`Delete ${event.name}?`)) return;
    setNotice('');
    setActionError('');
    try {
      await api(`/events/${event.id}`, { method: 'DELETE' });
      done('Event deleted.');
    } catch (failure) {
      setActionError(failure.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Upcoming events</h1>
        {isAdmin && (
          <button className="btn-primary" onClick={() => open('form')}>
            Add event
          </button>
        )}
      </div>
      <SearchFilters onSearch={(form) => setQuery(toSearchQuery(form))} />
      <Alert tone="success">{notice}</Alert>
      <Alert>{error || actionError}</Alert>
      {events === null && <p className="text-slate-500">Loading events…</p>}
      {events?.length === 0 && !error && <p className="text-slate-500">No events found.</p>}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {events?.map((event) => (
          <EventCard key={event.id} event={event} onBook={isAdmin ? undefined : () => open('book', event)}>
            {isAdmin && (
              <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3">
                <button className="btn-secondary col-span-3" onClick={() => open('tickets', event)}>
                  View tickets
                </button>
                <button className="btn-secondary px-2" onClick={() => open('form', event)}>
                  Edit
                </button>
                <button className="btn-secondary px-2" onClick={() => open('seats', event)}>
                  Add seats
                </button>
                <button className="btn-secondary px-2 text-red-700" onClick={() => remove(event)}>
                  Delete
                </button>
              </div>
            )}
          </EventCard>
        ))}
      </div>
      {dialog?.type === 'book' && <Booking event={dialog.event} onClose={close} onBooked={done} />}
      {dialog?.type === 'tickets' && <TicketsDialog event={dialog.event} onClose={close} />}
      {dialog?.type === 'form' && <EventForm event={dialog.event} onClose={close} onSaved={done} />}
      {dialog?.type === 'seats' && <AddSeatsDialog event={dialog.event} onClose={close} onSaved={done} />}
    </div>
  );
}
