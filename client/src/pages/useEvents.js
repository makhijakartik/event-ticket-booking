import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';

/** Loads upcoming events, or search results when a query is given. */
export function useEvents(query) {
  const { api } = useAuth();
  const [state, setState] = useState({ events: null, error: '' });

  const reload = useCallback(async () => {
    try {
      const { events } = await api(query ? `/events/search?${query}` : '/events');
      setState({ events, error: '' });
    } catch (failure) {
      setState({ events: [], error: failure.message });
    }
  }, [api, query]);

  useEffect(() => {
    reload();
    // Seat counts change as others hold and release places.
    const timer = setInterval(reload, 3000);
    return () => clearInterval(timer);
  }, [reload]);

  return { ...state, reload };
}
