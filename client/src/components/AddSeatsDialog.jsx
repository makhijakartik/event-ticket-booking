import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { plural } from '../lib/format';
import { tierWord } from '../lib/seating';
import Alert from './Alert';
import Field from './Field';
import Modal from './Modal';

/** General: more seats. Tiered: more seats in a tier. Seat map: more rows in a section. */
export default function AddSeatsDialog({ event, onClose, onSaved }) {
  const { api } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const unit = event.seatingType === 'seatmap' ? 'row' : 'seat';

  async function submit(submitEvent) {
    submitEvent.preventDefault();
    const form = new FormData(submitEvent.currentTarget);
    const amount = Number(form.get('amount'));
    const body = { ...(event.tiers && { tierId: Number(form.get('tierId')) }), [`${unit}s`]: amount };
    setBusy(true);
    setError('');
    try {
      await api(`/events/${event.id}/add-seats`, { method: 'POST', body });
      onSaved(`Added ${plural(amount, unit)} to ${event.name}.`);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return (
    <Modal title={`Add seats to ${event.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Alert>{error}</Alert>
        {event.tiers && (
          <Field label={tierWord(event.seatingType)} name="tierId" as="select">
            {event.tiers.map((tier) => (
              <option key={tier.id} value={tier.id}>
                {tier.name}
              </option>
            ))}
          </Field>
        )}
        <Field label={unit === 'row' ? 'Rows to add' : 'Seats to add'} name="amount" type="number" min="1" step="1" required />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Close
          </button>
          <button className="btn-primary" disabled={busy}>
            Add
          </button>
        </div>
      </form>
    </Modal>
  );
}
