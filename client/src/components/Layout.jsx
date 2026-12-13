import { NavLink, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import Logo from './Logo';

const linkClass = ({ isActive }) =>
  `rounded-full px-4 py-2 text-sm font-semibold transition ${isActive ? 'bg-white text-ink' : 'text-slate-300 hover:bg-white/10 hover:text-white'}`;

/** Header and page frame for logged-in users. Visitors go to /login. */
export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  if (!user) return <Navigate to="/login" replace />;

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-white/10 bg-ink/95 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3">
          <Logo className="mr-4" />
          <NavLink to="/" end className={linkClass}>
            Events
          </NavLink>
          {isAdmin && (
            <NavLink to="/history" className={linkClass}>
              History
            </NavLink>
          )}
          {!isAdmin && (
            <NavLink to="/bookings" className={linkClass}>
              My Bookings
            </NavLink>
          )}
          <span className="ml-auto flex items-center gap-2 text-sm font-medium text-slate-200">
            <span
              className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-orange-400 text-sm font-bold text-white"
              aria-hidden="true"
            >
              {user.name.charAt(0).toUpperCase()}
            </span>
            {user.name}
            {isAdmin && (
              <span className="rounded-full bg-orange-500 px-2 py-0.5 text-xs font-bold text-white">Admin</span>
            )}
          </span>
          <button className="btn px-3 py-2 text-slate-300 hover:text-white" onClick={logout}>
            Log out
          </button>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </>
  );
}
