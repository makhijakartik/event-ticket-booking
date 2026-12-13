/** A labelled form control. Pass "as" to render a select instead of an input. */
export default function Field({ label, as: Control = 'input', className = '', ...props }) {
  return (
    <label className={`block text-sm font-medium text-slate-700 ${className}`}>
      {label}
      <Control className="input mt-1 font-normal" {...props} />
    </label>
  );
}
