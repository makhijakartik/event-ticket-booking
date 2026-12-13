import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeApi } from './fakeApi';
import { renderApp } from './renderApp';

const user = { id: 1, name: 'Asha', email: 'asha@example.com', role: 'USER' };
const events = { 'GET /api/events': { body: { events: [] } } };

async function fill(fields) {
  for (const [label, value] of Object.entries(fields)) {
    await userEvent.type(screen.getByLabelText(label), value);
  }
}

describe('authentication screens', () => {
  it('sends visitors to the login page', () => {
    renderApp('/');

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });

  it('logs in and shows the events', async () => {
    fakeApi({ 'POST /api/auth/login': { body: { token: 't', user } }, ...events });
    renderApp('/login');

    await fill({ Email: user.email, Password: 'secret-pass-1' });
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument();
  });

  it('shows the error from the server', async () => {
    fakeApi({
      'POST /api/auth/login': { status: 401, body: { error: 'Email or password is incorrect' } },
    });
    renderApp('/login');

    await fill({ Email: user.email, Password: 'wrong-pass-1' });
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect');
  });

  it('registers, then logs in', async () => {
    const calls = fakeApi({
      'POST /api/auth/register': { status: 201, body: { user } },
      'POST /api/auth/login': { body: { token: 't', user } },
      ...events,
    });
    renderApp('/register');

    await fill({ Name: 'Asha', Email: user.email, Password: 'secret-pass-1' });
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument();
    expect(calls.map((c) => c.path).slice(0, 2)).toEqual([
      '/api/auth/register',
      '/api/auth/login',
    ]);
  });

  it('logs out', async () => {
    fakeApi(events);
    renderApp('/', user);

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });
});
