import { formatMoney } from '../lib/format';

/** Total and the two buttons, shared by both booking dialogs. */
export default function BookingFooter({ total, busy, disabled, onClose }) {
  return (
    <>
      <p className="flex justify-between border-t border-slate-200 pt-3 text-lg font-bold">
        <span>Total</span>
        <span>{total === null ? '—' : formatMoney(total)}</span>
      </p>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={onClose}>
          Close
        </button>
        <button className="btn-primary" disabled={busy || disabled}>
          {busy ? 'Booking…' : 'Confirm booking'}
        </button>
      </div>
    </>
  );
}
