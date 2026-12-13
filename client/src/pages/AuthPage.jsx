import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import Alert from '../components/Alert';
import Field from '../components/Field';
import Icon from '../components/Icon';
import Logo from '../components/Logo';
import { capitalise } from '../lib/format';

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
    <main className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      <section className="stage flex flex-col justify-between gap-10 p-8 lg:p-14">
        <Logo />
        <div>
          <p className="font-display text-4xl leading-[1.05] font-extrabold sm:text-6xl">
            Be there when
            <span className="block bg-gradient-to-r from-violet-300 via-fuchsia-300 to-orange-300 bg-clip-text text-transparent">
              the lights go up.
            </span>
          </p>
          <ul className="mt-8 flex flex-wrap gap-2">
            {['concert', 'sports', 'theatre', 'conference'].map((category) => (
              <li key={category} className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold">
                <Icon name={category} />
                {capitalise(category)}
              </li>
            ))}
          </ul>
        </div>
        <p className="hidden text-sm text-slate-400 lg:block">Pick your seat. Hold it. It's yours.</p>
      </section>

      <div className="grid place-items-center px-4 py-10">
        <form key={mode} onSubmit={submit} className="card w-full max-w-sm space-y-4 p-8">
          <h1 className="text-3xl font-extrabold text-ink">{copy.title}</h1>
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
            <Link className="font-bold text-violet-700 hover:underline" to={copy.link[0]}>
              {copy.link[1]}
            </Link>
          </p>
        </form>
      </div>
    </main>
  );
}
