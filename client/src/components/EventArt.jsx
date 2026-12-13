import Icon from './Icon';

const GRADIENTS = {
  concert: 'from-fuchsia-600 via-rose-500 to-orange-400',
  conference: 'from-sky-600 via-blue-600 to-indigo-700',
  sports: 'from-emerald-500 via-teal-600 to-cyan-700',
  theatre: 'from-violet-700 via-purple-600 to-pink-500',
  other: 'from-amber-500 via-orange-500 to-rose-500',
};

/** The event's photo, or artwork in its category colours when there is none. */
export default function EventArt({ event, className = '' }) {
  if (event.imageUrl) {
    return <img src={event.imageUrl} alt={event.name} loading="lazy" className={`w-full object-cover ${className}`} />;
  }
  return (
    <div
      className={`relative grid w-full place-items-center overflow-hidden bg-gradient-to-br text-white ${GRADIENTS[event.category] ?? GRADIENTS.other} ${className}`}
      aria-hidden="true"
    >
      <span className="absolute -top-10 -right-6 h-36 w-36 rounded-full bg-white/15" />
      <span className="absolute -bottom-14 -left-8 h-44 w-44 rounded-full bg-black/10" />
      <Icon name={event.category} className="h-16 w-16 opacity-90" />
    </div>
  );
}
