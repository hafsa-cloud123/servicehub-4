import { useState } from 'react';
import useFetch from '../hooks/useFetch.js';
import { cancelBooking, getErrorMessage, getMyBookings } from '../services/api.js';
import BookingCard from '../components/BookingCard.jsx';
import StatusTabs from '../components/StatusTabs.jsx';
import ReviewForm from '../components/ReviewForm.jsx';
import Pagination from '../components/Pagination.jsx';
import Loader from '../components/Loader.jsx';
import Alert from '../components/Alert.jsx';

// Customer page: all my bookings, cancel, and review after completion
export default function MyBookings() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [reviewingId, setReviewingId] = useState(null);

  const { data, loading, error, reload } = useFetch(() => getMyBookings({ status, page, limit: 5 }), [status, page]);

  const changeStatus = (value) => {
    setStatus(value);
    setPage(1);
  };

  const cancel = async (booking) => {
    if (!window.confirm('Cancel this booking?')) return;
    setBusyId(booking._id);
    try {
      await cancelBooking(booking._id);
      setMessage({ type: 'success', text: 'Booking cancelled' });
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
        <h1>My bookings</h1>
      </div>
      {message && <Alert type={message.type} onClose={() => setMessage(null)}>{message.text}</Alert>}
      <StatusTabs value={status} onChange={changeStatus} />

      {loading && <Loader label="Loading your bookings…" />}
      {error && <Alert type="error" onRetry={reload}>{error}</Alert>}

      {data && data.data.length === 0 && (
        <div className="empty">
          <h3>No bookings here yet</h3>
          <p>{status ? 'Try another status tab.' : 'Find a service and book your first slot.'}</p>
        </div>
      )}

      {data && (
        <div className={`stack-lg ${loading ? 'is-loading' : ''}`}>
          {data.data.map((b) => (
            <BookingCard
              key={b._id}
              booking={b}
              viewer="customer"
              actions={
                <>
                  {['pending', 'confirmed'].includes(b.status) && (
                    <button type="button" className="btn btn-small btn-danger" disabled={busyId === b._id} onClick={() => cancel(b)}>
                      {busyId === b._id ? 'Cancelling…' : 'Cancel booking'}
                    </button>
                  )}
                  {b.status === 'completed' && !b.reviewed && reviewingId !== b._id && (
                    <button type="button" className="btn btn-small btn-primary" onClick={() => setReviewingId(b._id)}>Leave a review</button>
                  )}
                  {b.status === 'completed' && b.reviewed && <span className="muted">Reviewed ✓</span>}
                </>
              }
            >
              {reviewingId === b._id && (
                <ReviewForm
                  bookingId={b._id}
                  onDone={() => {
                    setReviewingId(null);
                    setMessage({ type: 'success', text: 'Thank you! Your review was added.' });
                    reload();
                  }}
                />
              )}
            </BookingCard>
          ))}
        </div>
      )}
      {data && <Pagination page={data.pagination.page} pages={data.pagination.pages} onChange={setPage} />}
    </>
  );
}
