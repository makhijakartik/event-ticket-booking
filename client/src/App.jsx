import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import Layout from './components/Layout';
import AuthPage from './pages/AuthPage';
import BookingsPage from './pages/BookingsPage';
import EventsPage from './pages/EventsPage';
import HistoryPage from './pages/HistoryPage';

export default function App() {
  const { isAdmin } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route element={<Layout />}>
        <Route path="/" element={<EventsPage />} />
        <Route path="/history" element={isAdmin ? <HistoryPage /> : <Navigate to="/" replace />} />
        <Route path="/bookings" element={isAdmin ? <Navigate to="/" replace /> : <BookingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
