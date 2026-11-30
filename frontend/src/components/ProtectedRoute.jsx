import { Navigate, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import Loader from './Loader.jsx';
import Forbidden from '../pages/Forbidden.jsx';

// Wraps a page so only logged-in users (and optionally only certain roles) can open it.
//   <ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>
export default function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Loader label="Checking your session…" />;

  // Not logged in -> go to the login page and remember where the user wanted to go
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search, message: 'Please log in to continue.' }} />;
  }

  // Logged in, but the role is not allowed -> "Access denied" page
  if (roles && !roles.includes(user.role)) return <Forbidden />;

  return children;
}
