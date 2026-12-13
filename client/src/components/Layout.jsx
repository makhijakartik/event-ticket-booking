import { NavLink, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

const linkClass = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-white/10 text-white' : 'text-slate-300 hover:text-white'}`;

/** Header and page frame for logged-in users. Visitors go to /login. */
export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  if (!user) return <Navigate to="/login" replace />;

  return (
    <>
      <header className="bg-slate-900">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3">
          <span className="mr-4 text-xl font-black tracking-tight text-white">
            Marquee<span className="text-rose-500">.</span>
          </span>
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
          <span className="ml-auto text-sm text-slate-400">
            {user.name}
            {isAdmin && (
              <span className="ml-2 rounded-full bg-rose-600 px-2 py-0.5 text-xs font-semibold text-white">
                Admin
              </span>
            )}
          </span>
          <button className="btn text-slate-300 hover:text-white" onClick={logout}>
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
