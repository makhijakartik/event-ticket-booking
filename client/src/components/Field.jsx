/** A labelled form control. Pass "as" to render a select or textarea instead. */
export default function Field({ label, as: Control = 'input', className = '', ...props }) {
  return (
    <label className={`block text-xs font-bold tracking-wide text-slate-500 uppercase ${className}`}>
      {label}
      <Control className="input mt-1.5 font-medium tracking-normal normal-case" {...props} />
    </label>
  );
}
