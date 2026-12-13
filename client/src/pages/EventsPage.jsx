import { useState } from 'react';
import Alert from '../components/Alert';
import BookDialog from '../components/BookDialog';
import EventCard from '../components/EventCard';
import SearchFilters from '../components/SearchFilters';
import { toSearchQuery } from '../lib/searchQuery';
import { useEvents } from './useEvents';

export default function EventsPage() {
  const [query, setQuery] = useState('');
  const { events, error, reload } = useEvents(query);
  const [booking, setBooking] = useState(null);
  const [notice, setNotice] = useState('');

  function openBooking(event) {
    setNotice('');
    setBooking(event);
  }

  function booked(message) {
    setBooking(null);
    setNotice(message);
    reload();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Upcoming events</h1>
      <SearchFilters onSearch={(form) => setQuery(toSearchQuery(form))} />
      <Alert tone="success">{notice}</Alert>
      <Alert>{error}</Alert>
      {events === null && <p className="text-slate-500">Loading events…</p>}
      {events?.length === 0 && !error && <p className="text-slate-500">No events found.</p>}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {events?.map((event) => (
          <EventCard key={event.id} event={event} onBook={openBooking} />
        ))}
      </div>
      {booking && <BookDialog event={booking} onClose={() => setBooking(null)} onBooked={booked} />}
    </div>
  );
}
