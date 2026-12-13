/** Error (announced to screen readers) or success message. */
export default function Alert({ children, tone = 'error' }) {
  if (!children) return null;
  const colors =
    tone === 'error'
      ? 'border-red-200 bg-red-50 text-red-800'
      : 'border-emerald-200 bg-emerald-50 text-emerald-800';
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-lg border px-3 py-2 text-sm ${colors}`}>
      {children}
    </p>
  );
}
