import { Link, NavLink, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';

// The links change with the role of the logged-in user
const LINKS = {
  customer: [{ to: '/my-bookings', label: 'My bookings' }],
  provider: [
    { to: '/my-services', label: 'My services' },
    { to: '/provider/bookings', label: 'Booking requests' },
  ],
  admin: [
    { to: '/admin', label: 'Dashboard', end: true },
    { to: '/admin/users', label: 'Users' },
    { to: '/admin/bookings', label: 'Bookings' },
    { to: '/categories', label: 'Categories' },
  ],
};

export default function Navbar() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand">
          <img src="/favicon.svg" alt="" width="28" height="28" />
          ServiceHub
        </Link>

        <nav className="nav-links" aria-label="Main">
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/services" end>Services</NavLink>
          {user && LINKS[user.role]?.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end}>{l.label}</NavLink>
          ))}
        </nav>

        <div className="nav-user">
          {!loading && !user && (
            <>
              <Link to="/login" className="btn">Log in</Link>
              <Link to="/register" className="btn btn-accent">Sign up</Link>
            </>
          )}
          {user && (
            <>
              {user.role === 'provider' && <Link to="/services/new" className="btn btn-accent">Add service</Link>}
              <Link to="/profile" className="user-chip" title="My profile">
                <span className="user-name">{user.name}</span>
                <span className={`role-tag role-${user.role}`}>{user.role}</span>
              </Link>
              <button type="button" className="btn" onClick={handleLogout}>Log out</button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
