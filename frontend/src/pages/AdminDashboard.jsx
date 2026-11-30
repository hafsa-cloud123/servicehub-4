import { Link } from 'react-router-dom';
import useFetch from '../hooks/useFetch.js';
import { getStats } from '../services/api.js';
import { formatDate, formatPrice } from '../utils/format.js';
import StatusBadge from '../components/StatusBadge.jsx';
import Loader from '../components/Loader.jsx';
import Alert from '../components/Alert.jsx';

// 1 customer, 2 customers
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const Stat = ({ label, value, hint }) => (
  <div className="card stat">
    <p className="stat-label">{label}</p>
    <p className="stat-value">{value}</p>
    {hint && <p className="muted small-print">{hint}</p>}
  </div>
);

// Admin page: numbers about the whole platform
export default function AdminDashboard() {
  const { data, loading, error, reload } = useFetch(getStats);

  if (loading) return <Loader label="Loading statistics…" />;
  if (error) return <Alert type="error" onRetry={reload}>{error}</Alert>;

  const s = data.data;
  return (
    <>
      <div className="page-head">
        <h1>Admin dashboard</h1>
      </div>

      <div className="stat-grid">
        <Stat label="Users" value={s.users.total} hint={`${plural(s.users.customers, 'customer')}, ${plural(s.users.providers, 'provider')}, ${plural(s.users.admins, 'admin')}`} />
        <Stat label="Active services" value={s.services.active} hint={`${s.categories} categories`} />
        <Stat label="Bookings" value={s.bookings.total} hint={`${s.bookings.pending} pending, ${s.bookings.confirmed} confirmed`} />
        <Stat label="Completed bookings" value={s.bookings.completed} hint={`${s.reviews} reviews written`} />
        <Stat label="Revenue (completed)" value={formatPrice(s.revenue)} />
      </div>

      <h2 className="section-title">Bookings by status</h2>
      <div className="status-row">
        {['pending', 'confirmed', 'completed', 'rejected', 'cancelled'].map((k) => (
          <div key={k} className="card status-cell">
            <StatusBadge status={k} />
            <strong>{s.bookings[k]}</strong>
          </div>
        ))}
      </div>

      <div className="section-head">
        <h2 className="section-title">Latest bookings</h2>
        <Link to="/admin/bookings">See all bookings</Link>
      </div>
      {s.recentBookings.length === 0 ? (
        <p className="muted">No bookings yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Service</th><th>Customer</th><th>Date</th><th>Status</th></tr>
            </thead>
            <tbody>
              {s.recentBookings.map((b) => (
                <tr key={b._id}>
                  <td>{b.service?.title || 'Removed service'}</td>
                  <td>{b.customer?.name}</td>
                  <td>{formatDate(b.date)}</td>
                  <td><StatusBadge status={b.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
