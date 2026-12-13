import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';
import { AuthProvider } from '../auth/AuthContext';

/** Renders the whole app at a path, optionally already logged in. */
export function renderApp(path = '/', user = null) {
  if (user) localStorage.setItem('session', JSON.stringify({ token: 'test-token', user }));
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}
