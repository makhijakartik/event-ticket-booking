const PATHS = {
  concert: 'M9 18V5l12-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zm12-2a3 3 0 11-6 0 3 3 0 016 0z',
  conference: 'M12 15a3 3 0 003-3V6a3 3 0 10-6 0v6a3 3 0 003 3zm-7-3a7 7 0 0014 0M12 19v3',
  sports: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4zM17 5h3a3 3 0 01-3 4M7 5H4a3 3 0 003 4',
  theatre: 'M3 4h18v7a9 9 0 01-18 0V4zm5 5h.01M16 9h.01M8.5 14c2 1.7 5 1.7 7 0',
  other: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8L12 3z',
  pin: 'M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zm0-8.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zm0-14v5l3 2',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zm9 2l-4-4',
  plus: 'M12 5v14M5 12h14',
  ticket: 'M3 8a2 2 0 012-2h14a2 2 0 012 2v2a2 2 0 000 4v2a2 2 0 01-2 2H5a2 2 0 01-2-2v-2a2 2 0 000-4V8zm11-1v10',
};

/** Small line icons. Decorative, so screen readers skip them. */
export default function Icon({ name, className = 'h-4 w-4' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name] ?? PATHS.other} />
    </svg>
  );
}
