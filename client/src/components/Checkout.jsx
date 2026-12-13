import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { formatMoney } from '../lib/format';
import Alert from './Alert';
import Modal from './Modal';

// The pause that imitates a payment gateway. No real payment is made.
const PROCESSING_MS = import.meta.env.MODE === 'test' ? 0 : 1800;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/**
 * Simulated payment for a hold: a countdown, then success or time out.
 *
 * @param {object} hold what the server reserved, with "secondsLeft"
 * @param {() => void} onPaid the user has seen the confirmation
 * @param {() => void} onClose the payment was abandoned
 * @param {() => void} onRetry choose again after running out of time
 */
export default function Checkout({ hold, event, onPaid, onClose, onRetry }) {
  const { api } = useAuth();
  const [stage, setStage] = useState('waiting');
  const [left, setLeft] = useState(hold.secondsLeft);
  const [ticketIds, setTicketIds] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (stage !== 'waiting') return undefined;
    // Measured against a fixed deadline, so a background tab cannot slow it down.
    const deadline = Date.now() + hold.secondsLeft * 1000;
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining === 0) setStage('expired');
    }, 250);
    return () => clearInterval(timer);
  }, [stage, hold.secondsLeft]);

  async function pay() {
    setStage('processing');
    try {
      const { booking } = await api(`/bookings/${hold.id}/pay`, { method: 'POST' });
      await pause(PROCESSING_MS);
      setTicketIds(booking.ticketIds);
      setStage('paid');
    } catch (failure) {
      setError(failure.message);
      setStage('expired');
    }
  }

  const release = useCallback(
    // If this fails the server still frees the places when the time is up.
    () => api(`/bookings/${hold.id}/release`, { method: 'POST' }).catch(() => {}),
    [api, hold.id],
  );

  const close = useCallback(async () => {
    if (stage === 'processing') return;
    if (stage === 'paid') return onPaid();
    await release();
    onClose();
  }, [stage, release, onPaid, onClose]);

  return (
    <Modal title="Payment" onClose={close}>
      {stage === 'waiting' && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            {event.name} is held for you. Pay before the timer ends.
          </p>
          <p role="timer" className={`text-center text-5xl font-black tabular-nums ${left <= 10 ? 'text-red-600' : ''}`}>
            {clock(left)}
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full transition-all duration-1000 ease-linear ${left <= 10 ? 'bg-red-500' : 'bg-fuchsia-500'}`}
              style={{ width: `${(left / hold.secondsLeft) * 100}%` }}
            />
          </div>
          <p className="rounded-xl bg-gradient-to-br from-slate-800 to-slate-600 p-4 font-mono text-sm text-white">
            •••• •••• •••• 4242
            <span className="mt-3 block text-xs text-slate-300">Demo card · no money is taken</span>
          </p>
          <button className="btn-primary w-full" onClick={pay}>
            Pay {formatMoney(hold.totalPrice)}
          </button>
          <button className="btn-secondary w-full" onClick={close}>
            Cancel payment
          </button>
        </div>
      )}
      {stage === 'processing' && (
        <div className="grid place-items-center gap-4 py-10">
          <div className="h-14 w-14 animate-spin rounded-full border-4 border-slate-200 border-t-fuchsia-600" />
          <p className="font-semibold">Processing payment…</p>
        </div>
      )}
      {stage === 'paid' && (
        <div className="space-y-3 text-center">
          <div className="pop mx-auto grid h-20 w-20 place-items-center rounded-full bg-emerald-500">
            <svg viewBox="0 0 24 24" className="h-11 w-11 fill-none stroke-white stroke-3" aria-hidden="true">
              <path className="tick" d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <p className="text-xl font-bold">Booking confirmed</p>
          <ul className="flex flex-wrap justify-center gap-1">
            {ticketIds.map((id) => (
              <li key={id} className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs">
                {id}
              </li>
            ))}
          </ul>
          <button className="btn-primary w-full" onClick={onPaid}>
            Done
          </button>
        </div>
      )}
      {stage === 'expired' && (
        <div className="space-y-3 text-center">
          <p className="text-xl font-bold">Time is up</p>
          <Alert>{error}</Alert>
          <p className="text-sm text-slate-600">The seats were released and you have not been charged.</p>
          <button
            className="btn-primary w-full"
            onClick={async () => {
              await release();
              onRetry();
            }}
          >
            Choose again
          </button>
        </div>
      )}
    </Modal>
  );
}
