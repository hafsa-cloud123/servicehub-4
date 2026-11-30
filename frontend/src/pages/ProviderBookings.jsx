import { useState } from 'react';
import useFetch from '../hooks/useFetch.js';
import { getErrorMessage, getProviderBookings, updateBookingStatus } from '../services/api.js';
import BookingCard from '../components/BookingCard.jsx';
import StatusTabs from '../components/StatusTabs.jsx';
import Pagination from '../components/Pagination.jsx';
import Loader from '../components/Loader.jsx';
import Alert from '../components/Alert.jsx';

// Provider page: booking requests for my services. Confirm, reject or complete them.
export default function ProviderBookings() {
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const { data, loading, error, reload } = useFetch(() => getProviderBookings({ status, page, limit: 5 }), [status, page]);

  const changeStatus = (value) => {
    setStatus(value);
    setPage(1);
  };

  const change = async (booking, next) => {
    setBusyId(booking._id);
    try {
      await updateBookingStatus(booking._id, next);
      setMessage({ type: 'success', text: `Booking ${next}` });
      reload();
    } catch (err) {
      setMessage({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>Booking requests</h1>
      </div>
      {message && <Alert type={message.type} onClose={() => setMessage(null)}>{message.text}</Alert>}
      <StatusTabs value={status} onChange={changeStatus} />

      {loading && <Loader label="Loading requests…" />}
      {error && <Alert type="error" onRetry={reload}>{error}</Alert>}

      {data && data.data.length === 0 && (
        <div className="empty">
          <h3>No {status || ''} bookings</h3>
          <p>New requests from customers will appear here.</p>
        </div>
      )}

      {data && (
        <div className={`stack-lg ${loading ? 'is-loading' : ''}`}>
          {data.data.map((b) => (
            <BookingCard
              key={b._id}
              booking={b}
              viewer="provider"
              actions={
                <>
                  {b.status === 'pending' && (
                    <>
                      <button type="button" className="btn btn-small btn-primary" disabled={busyId === b._id} onClick={() => change(b, 'confirmed')}>Confirm</button>
                      <button type="button" className="btn btn-small btn-danger" disabled={busyId === b._id} onClick={() => change(b, 'rejected')}>Reject</button>
                    </>
                  )}
                  {b.status === 'confirmed' && (
                    <button type="button" className="btn btn-small btn-primary" disabled={busyId === b._id} onClick={() => change(b, 'completed')}>Mark as completed</button>
                  )}
                </>
              }
            />
          ))}
        </div>
      )}
      {data && <Pagination page={data.pagination.page} pages={data.pagination.pages} onChange={setPage} />}
    </>
  );
}
