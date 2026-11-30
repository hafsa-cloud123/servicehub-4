import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import useFetch from '../hooks/useFetch.js';
import useFlash from '../hooks/useFlash.js';
import { deleteReview, deleteService, getErrorMessage, getService, getServiceReviews } from '../services/api.js';
import { formatDays, formatDuration, formatPrice, formatTime } from '../utils/format.js';
import BookingPanel from '../components/BookingPanel.jsx';
import Pagination from '../components/Pagination.jsx';
import Stars from '../components/Stars.jsx';
import Loader from '../components/Loader.jsx';
import Alert from '../components/Alert.jsx';

function Reviews({ serviceId, isAdmin, onChanged }) {
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState(null);
  const { data, loading, error, reload } = useFetch(() => getServiceReviews(serviceId, { page, limit: 5 }), [serviceId, page]);

  const remove = async (id) => {
    if (!window.confirm('Remove this review?')) return;
    try {
      await deleteReview(id);
      setMessage({ type: 'success', text: 'Review removed' });
      reload();
      onChanged();
    } catch (err) {
      setMessage({ type: 'error', text: getErrorMessage(err) });
    }
  };

  return (
    <section className="section">
      <h2>Reviews</h2>
      {message && <Alert type={message.type} onClose={() => setMessage(null)}>{message.text}</Alert>}
      {loading && <Loader label="Loading reviews…" />}
      {error && <Alert type="error" onRetry={reload}>{error}</Alert>}
      {data && data.data.length === 0 && <p className="muted">No reviews yet. Reviews appear after a customer completes a booking.</p>}
      {data && data.data.length > 0 && (
        <ul className="review-list">
          {data.data.map((r) => (
            <li key={r._id} className="card review">
              <div className="review-top">
                <strong>{r.customer?.name}</strong>
                <Stars value={r.rating} />
              </div>
              {r.comment && <p>{r.comment}</p>}
              <p className="muted small-print">{new Date(r.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
              {isAdmin && <button type="button" className="btn btn-small btn-danger" onClick={() => remove(r._id)}>Remove review</button>}
            </li>
          ))}
        </ul>
      )}
      {data && <Pagination page={data.pagination.page} pages={data.pagination.pages} onChange={setPage} />}
    </section>
  );
}

export default function ServiceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [flash, setFlash] = useFlash();
  const { data, loading, error, reload } = useFetch(() => getService(id), [id]);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const handleDelete = async () => {
    if (!window.confirm('Delete this service? This cannot be undone.')) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const res = await deleteService(id);
      navigate(user.role === 'provider' ? '/my-services' : '/services', { state: { flash: { type: 'success', text: res.message } } });
    } catch (err) {
      setDeleteError(getErrorMessage(err));
      setDeleting(false);
    }
  };

  // Full-page loader only on the first load. When the service is refreshed in the background
  // (for example after a review is removed) the page stays visible, so messages are not lost.
  if (loading && !data) return <Loader label="Loading service…" />;
  if (error && !data) {
    return (
      <>
        <Alert type="error" onRetry={reload}>{error}</Alert>
        <Link to="/services">Back to services</Link>
      </>
    );
  }

  const s = data.data;
  const isOwner = user?.role === 'provider' && s.provider?._id === user._id;
  const isAdmin = user?.role === 'admin';

  return (
    <>
      <p><Link to="/services">← All services</Link></p>
      {flash && <Alert type={flash.type} onClose={() => setFlash(null)}>{flash.text}</Alert>}
      {deleteError && <Alert type="error" onClose={() => setDeleteError('')}>{deleteError}</Alert>}

      <div className="detail">
        <article>
          <span className="tag">{s.category?.name}</span>
          <h1>{s.title}</h1>
          <p className="muted">Offered by {s.provider?.name} in {s.city}</p>
          <p className="description">{s.description}</p>

          <dl className="facts">
            <div><dt>Price</dt><dd className="price">{formatPrice(s.price)}</dd></div>
            <div><dt>Duration</dt><dd>{formatDuration(s.durationMinutes)}</dd></div>
            <div><dt>Working days</dt><dd>{formatDays(s.workingDays)}</dd></div>
            <div><dt>Working hours</dt><dd>{formatTime(s.startTime)} to {formatTime(s.endTime)}</dd></div>
            <div><dt>Rating</dt><dd>{s.reviewCount > 0 ? `★ ${s.averageRating.toFixed(1)} (${s.reviewCount} reviews)` : 'No reviews yet'}</dd></div>
          </dl>
        </article>

        <aside className="card side">
          <BookingPanel service={s} />

          {(isOwner || isAdmin) && (
            <>
              <hr />
              <h3>{isOwner ? 'Manage this service' : 'Admin actions'}</h3>
              <div className="stack">
                {isOwner && <Link to={`/services/${s._id}/edit`} className="btn btn-primary">Edit service</Link>}
                <button type="button" className="btn btn-danger" onClick={handleDelete} disabled={deleting}>
                  {deleting ? 'Deleting…' : 'Delete service'}
                </button>
              </div>
            </>
          )}
        </aside>
      </div>

      <Reviews serviceId={id} isAdmin={isAdmin} onChanged={reload} />
    </>
  );
}
