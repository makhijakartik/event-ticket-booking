import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { toEventPayload } from '../lib/eventPayload';
import { toDataUrl } from '../lib/image';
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

  /** Uploads or removes the picture, after the event itself is saved. */
  async function saveImage(id, file, remove) {
    if (file?.size) {
      await api(`/events/${id}/image`, { method: 'PUT', body: { image: await toDataUrl(file) } });
    } else if (remove) {
      await api(`/events/${id}/image`, { method: 'DELETE' });
    }
  }

  async function submit(submitEvent) {
    submitEvent.preventDefault();
    const form = new FormData(submitEvent.currentTarget);
    const file = submitEvent.currentTarget.elements.image.files[0];
    const body = toEventPayload(form, event);
    const done = editing ? 'Event updated.' : 'Event added.';
    setBusy(true);
    setError('');
    let saved;
    try {
      saved = await api(editing ? `/events/${event.id}` : '/events', {
        method: editing ? 'PUT' : 'POST',
        body,
      });
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
      return;
    }
    try {
      await saveImage(saved.event.id, file, form.get('removeImage') === 'on');
      onSaved(done);
    } catch (failure) {
      // The event exists now, so saving the form again would create it twice.
      onSaved(`${done} The image was not saved: ${failure.message}`);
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
        <Field
          className="sm:col-span-2"
          label="Description"
          name="description"
          as="textarea"
          rows="4"
          maxLength="2000"
          placeholder="What should people know about this event?"
          defaultValue={event?.description}
        />
        <Field
          className="sm:col-span-2"
          label="Event image"
          name="image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
        />
        {event?.imageUrl && (
          <div className="flex items-center gap-3 sm:col-span-2">
            <img src={event.imageUrl} alt="Current" className="h-16 w-24 rounded-lg object-cover" />
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" name="removeImage" />
              Remove current image
            </label>
          </div>
        )}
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
