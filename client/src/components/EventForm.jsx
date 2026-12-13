import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { CATEGORIES, capitalise } from '../lib/format';
import Alert from './Alert';
import Field from './Field';
import Modal from './Modal';

/** ISO time to the value a datetime-local input expects, in local time. */
function toLocalInput(iso) {
  const date = new Date(iso);
  return new Date(date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

/** Adds a new event, or edits the one passed in. */
export default function EventForm({ event, onClose, onSaved }) {
  const { api } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const editing = Boolean(event);

  async function submit(submitEvent) {
    submitEvent.preventDefault();
    const data = Object.fromEntries(new FormData(submitEvent.currentTarget));
    data.startsAt = new Date(data.startsAt).toISOString();
    data.price = Number(data.price);
    if (!editing) data.seatsAvailable = Number(data.seatsAvailable);

    setBusy(true);
    setError('');
    try {
      await api(editing ? `/events/${event.id}` : '/events', {
        method: editing ? 'PUT' : 'POST',
        body: data,
      });
      onSaved(editing ? 'Event updated.' : 'Event added.');
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return (
    <Modal title={editing ? 'Edit event' : 'Add event'} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Alert>{error}</Alert>
        </div>
        <Field label="Event code" name="code" required maxLength="30" defaultValue={event?.code} />
        <Field label="Category" name="category" as="select" defaultValue={event?.category ?? 'concert'}>
          {CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {capitalise(category)}
            </option>
          ))}
        </Field>
        <Field className="sm:col-span-2" label="Name" name="name" required defaultValue={event?.name} />
        <Field className="sm:col-span-2" label="Venue" name="venue" required defaultValue={event?.venue} />
        <Field
          className="sm:col-span-2"
          label="Date and time"
          name="startsAt"
          type="datetime-local"
          required
          defaultValue={event && toLocalInput(event.startsAt)}
        />
        <Field label="Ticket price (₹)" name="price" type="number" min="0" step="0.01" required defaultValue={event?.price} />
        {!editing && <Field label="Seats available" name="seatsAvailable" type="number" min="0" step="1" required />}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Close
          </button>
          <button className="btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save event'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
