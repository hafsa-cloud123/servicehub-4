import { Link } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import { homeFor } from '../utils/format.js';

// Shown when a logged-in user opens a page that is not meant for their role.
export default function Forbidden() {
  const { user } = useAuth();
  return (
    <div className="empty">
      <h1>Access denied</h1>
      <p>Your account type ({user?.role}) is not allowed to open this page.</p>
      <Link to={user ? homeFor(user.role) : '/'} className="btn btn-primary">Go to my page</Link>
    </div>
  );
}
