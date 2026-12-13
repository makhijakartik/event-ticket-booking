import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import AddSeatsDialog from '../components/AddSeatsDialog';
import Alert from '../components/Alert';
import BookDialog from '../components/BookDialog';
import DetailsDialog from '../components/DetailsDialog';
import Icon from '../components/Icon';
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
      <section className="stage -mt-2 space-y-6 rounded-[2rem] px-5 py-8 sm:px-10 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-sm font-bold tracking-[0.2em] text-orange-300 uppercase">
              {isAdmin ? 'Manage your line-up' : 'Your next night out'}
            </p>
            <h1 className="text-4xl font-extrabold sm:text-5xl">Upcoming events</h1>
            <p className="mt-2 max-w-md text-slate-300">
              Concerts, match days, talks and theatre. Pick a seat before someone else does.
            </p>
          </div>
          {isAdmin && (
            <button className="btn bg-white text-ink hover:bg-orange-100" onClick={() => open('form')}>
              <Icon name="plus" />
              Add event
            </button>
          )}
        </div>
        <SearchFilters onSearch={(form) => setQuery(toSearchQuery(form))} />
      </section>
      <Alert tone="success">{notice}</Alert>
      <Alert>{error || actionError}</Alert>
      {events === null && <p className="text-slate-500">Loading events…</p>}
      {events?.length === 0 && !error && (
        <div className="card grid place-items-center gap-3 py-16 text-slate-500">
          <Icon name="search" className="h-10 w-10 text-violet-300" />
          <p>No events found.</p>
        </div>
      )}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {events?.map((event) => (
          <EventCard
            key={event.id}
            event={event}
            onBook={isAdmin ? undefined : () => open('book', event)}
            onDetails={() => open('details', event)}
          >
            {isAdmin && (
              <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-2">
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
      {dialog?.type === 'details' && (
        <DetailsDialog
          event={dialog.event}
          onClose={close}
          onBook={isAdmin ? undefined : () => open('book', dialog.event)}
        />
      )}
      {dialog?.type === 'tickets' && <TicketsDialog event={dialog.event} onClose={close} />}
      {dialog?.type === 'form' && <EventForm event={dialog.event} onClose={close} onSaved={done} />}
      {dialog?.type === 'seats' && <AddSeatsDialog event={dialog.event} onClose={close} onSaved={done} />}
    </div>
  );
}
