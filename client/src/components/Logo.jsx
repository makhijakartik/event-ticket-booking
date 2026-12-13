import Icon from './Icon';

export default function Logo({ className = '' }) {
  return (
    <span className={`flex items-center gap-2 font-display text-2xl font-extrabold text-white ${className}`}>
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-orange-400">
        <Icon name="ticket" className="h-5 w-5" />
      </span>
      Marquee
    </span>
  );
}
