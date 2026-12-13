import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import Alert from '../components/Alert';
import Field from '../components/Field';

const COPY = {
  login: {
    title: 'Log in',
    action: 'Log in',
    prompt: 'New here?',
    link: ['/register', 'Create an account'],
  },
  register: {
    title: 'Create your account',
    action: 'Create account',
    prompt: 'Already registered?',
    link: ['/login', 'Log in instead'],
  },
};

/** Login and registration share one layout; "mode" picks which. */
export default function AuthPage({ mode }) {
  const auth = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const copy = COPY[mode];

  if (auth.user) return <Navigate to="/" replace />;

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await auth[mode](Object.fromEntries(new FormData(event.currentTarget)));
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-900 px-4">
      <div className="w-full max-w-sm">
        <p className="mb-1 text-center text-3xl font-black tracking-tight text-white">
          Marquee<span className="text-rose-500">.</span>
        </p>
        <p className="mb-6 text-center text-sm text-slate-400">Concerts, sport, theatre and more</p>
        <form key={mode} onSubmit={submit} className="space-y-4 rounded-2xl bg-white p-6 shadow-xl">
          <h1 className="text-xl font-bold">{copy.title}</h1>
          <Alert>{error}</Alert>
          {mode === 'register' && <Field label="Name" name="name" required autoComplete="name" />}
          <Field label="Email" name="email" type="email" required autoComplete="email" />
          <Field
            label="Password"
            name="password"
            type="password"
            required
            minLength={mode === 'register' ? 8 : undefined}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
          />
          <button className="btn-primary w-full" disabled={busy}>
            {busy ? 'Please wait…' : copy.action}
          </button>
          <p className="text-center text-sm text-slate-600">
            {copy.prompt}{' '}
            <Link className="font-semibold text-rose-600 hover:underline" to={copy.link[0]}>
              {copy.link[1]}
            </Link>
          </p>
        </form>
      </div>
    </main>
  );
}
