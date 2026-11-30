import { useState } from 'react';
import useFetch from '../hooks/useFetch.js';
import { getAllBookings } from '../services/api.js';
import { formatDate, formatPrice, formatSlot } from '../utils/format.js';
import StatusBadge from '../components/StatusBadge.jsx';
import StatusTabs from '../components/StatusTabs.jsx';
import Pagination from '../components/Pagination.jsx';
import Loader from '../components/Loader.jsx';
import Alert from '../components/Alert.jsx';

// Admin page: every booking on the platform
export default function AdminBookings() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch(() => getAllBookings({ status, page, limit: 10 }), [status, page]);

  return (
    <>
      <div className="page-head">
        <h1>All bookings</h1>
      </div>
      <StatusTabs value={status} onChange={(v) => { setStatus(v); setPage(1); }} />

      {loading && <Loader label="Loading bookings…" />}
      {error && <Alert type="error" onRetry={reload}>{error}</Alert>}
      {data && data.data.length === 0 && <div className="empty"><h3>No bookings found</h3></div>}

      {data && data.data.length > 0 && (
        <div className={`table-wrap ${loading ? 'is-loading' : ''}`}>
          <table className="table">
            <thead>
              <tr><th>Service</th><th>Customer</th><th>Provider</th><th>Date and time</th><th>Price</th><th>Status</th></tr>
            </thead>
            <tbody>
              {data.data.map((b) => (
                <tr key={b._id}>
                  <td>{b.service?.title || 'Removed service'}</td>
                  <td>{b.customer?.name}</td>
                  <td>{b.provider?.name}</td>
                  <td>{formatDate(b.date)}<br /><span className="muted">{formatSlot(b.timeSlot)}</span></td>
                  <td>{formatPrice(b.price)}</td>
                  <td><StatusBadge status={b.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pagination page={data.pagination.page} pages={data.pagination.pages} onChange={setPage} />}
    </>
  );
}
