import { Navigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import Loader from './Loader.jsx';
import { homeFor } from '../utils/format.js';

// Login and Register pages are only for visitors. A logged-in user is sent to their own page.
export default function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Loader label="Checking your session…" />;
  if (user) return <Navigate to={homeFor(user.role)} replace />;
  return children;
}
