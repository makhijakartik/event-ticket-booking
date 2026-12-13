import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { toEventPayload } from '../lib/eventPayload';
import { CATEGORIES, capitalise } from '../lib/format';
import { SEATING_TYPES, suggestedSeating, tierWord } from '../lib/seating';
import Alert from './Alert';
import Field from './Field';
import Modal from './Modal';
import TierFields from './TierFields';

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
  const [category, setCategory] = useState(event?.category ?? 'concert');
  const [chosenType, setChosenType] = useState(null);
  const editing = Boolean(event);
  const seatingType = event ? event.seatingType ?? 'general' : chosenType ?? suggestedSeating(category);

  async function submit(submitEvent) {
    submitEvent.preventDefault();
    const body = toEventPayload(new FormData(submitEvent.currentTarget), event);
    setBusy(true);
    setError('');
    try {
      await api(editing ? `/events/${event.id}` : '/events', { method: editing ? 'PUT' : 'POST', body });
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
        <Field
          label="Category"
          name="category"
          as="select"
          value={category}
          onChange={(change) => setCategory(change.target.value)}
        >
          {CATEGORIES.map((option) => (
            <option key={option} value={option}>
              {capitalise(option)}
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
          min={toLocalInput(new Date())}
          required
          defaultValue={event && toLocalInput(event.startsAt)}
        />
        {!editing && (
          <Field
            className="sm:col-span-2"
            label="Seating type"
            name="seatingType"
            as="select"
            value={seatingType}
            onChange={(change) => setChosenType(change.target.value)}
          >
            {Object.entries(SEATING_TYPES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Field>
        )}
        {seatingType === 'general' && (
          <>
            <Field label="Ticket price (₹)" name="price" type="number" min="0" step="0.01" required defaultValue={event?.price} />
            {!editing && <Field label="Seats available" name="seatsAvailable" type="number" min="0" step="1" required />}
          </>
        )}
        {seatingType !== 'general' && !editing && <TierFields key={seatingType} seatingType={seatingType} />}
        {seatingType !== 'general' &&
          event?.tiers.map((tier) => (
            <Field
              key={tier.id}
              label={`${tier.name} ${tierWord(seatingType).toLowerCase()} price (₹)`}
              name={`price-${tier.id}`}
              type="number"
              min="0"
              step="0.01"
              required
              defaultValue={tier.price}
            />
          ))}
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
