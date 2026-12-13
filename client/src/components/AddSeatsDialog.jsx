import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { plural } from '../lib/format';
import Alert from './Alert';
import Field from './Field';
import Modal from './Modal';

export default function AddSeatsDialog({ event, onClose, onSaved }) {
  const { api } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(submitEvent) {
    submitEvent.preventDefault();
    const seats = Number(new FormData(submitEvent.currentTarget).get('seats'));
    setBusy(true);
    setError('');
    try {
      await api(`/events/${event.id}/add-seats`, { method: 'POST', body: { seats } });
      onSaved(`Added ${plural(seats, 'seat')} to ${event.name}.`);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return (
    <Modal title={`Add seats to ${event.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Alert>{error}</Alert>
        <Field label="Seats to add" name="seats" type="number" min="1" step="1" required />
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
