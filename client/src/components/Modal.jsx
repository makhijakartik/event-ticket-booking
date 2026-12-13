import { useEffect } from 'react';

/** A centred dialog; Escape or a click outside closes it. */
export default function Modal({ title, onClose, wide = false, children }) {
  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-20 overflow-y-auto bg-ink/70 p-4 backdrop-blur-sm"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`mx-auto my-8 w-full overflow-hidden rounded-3xl bg-white shadow-2xl ${wide ? 'max-w-3xl' : 'max-w-md'}`}
      >
        <div className="h-1.5 bg-gradient-to-r from-violet-600 via-fuchsia-600 to-orange-500" />
        <div className="p-6">
          <h2 className="mb-4 text-2xl font-bold text-ink">{title}</h2>
          {children}
        </div>
      </div>
    </div>
  );
}
