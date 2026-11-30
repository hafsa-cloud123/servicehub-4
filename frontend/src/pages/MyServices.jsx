import { useState } from 'react';
import { Link } from 'react-router-dom';
import useFetch from '../hooks/useFetch.js';
import useFlash from '../hooks/useFlash.js';
import { deleteService, getErrorMessage, getMyServices } from '../services/api.js';
import { formatDays, formatPrice, formatTime } from '../utils/format.js';
import Loader from '../components/Loader.jsx';
import Alert from '../components/Alert.jsx';

// Provider page: my own services
export default function MyServices() {
  const { data, loading, error, reload } = useFetch(getMyServices);
  const [flash, setFlash] = useFlash();
  const [message, setMessage] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const remove = async (s) => {
    if (!window.confirm(`Delete "${s.title}"?`)) return;
    setBusyId(s._id);
    try {
      const res = await deleteService(s._id);
      setMessage({ type: 'success', text: res.message });
      reload();
    } catch (err) {
      setMessage({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setBusyId(null);
    }
  };

  const shown = message || flash;

  return (
    <>
      <div className="page-head">
        <h1>My services</h1>
        <Link to="/services/new" className="btn btn-primary">Add service</Link>
      </div>
      {shown && <Alert type={shown.type} onClose={() => { setMessage(null); setFlash(null); }}>{shown.text}</Alert>}

      {loading && <Loader label="Loading your services…" />}
      {error && <Alert type="error" onRetry={reload}>{error}</Alert>}

      {data && data.data.length === 0 && (
        <div className="empty">
          <h3>You have not added any service yet</h3>
          <p>Add your first service so customers can book it.</p>
          <Link to="/services/new" className="btn btn-primary">Add service</Link>
        </div>
      )}

      {data && data.data.length > 0 && (
        <ul className="list">
          {data.data.map((s) => (
            <li key={s._id} className="list-row">
              <div>
                <strong><Link to={`/services/${s._id}`}>{s.title}</Link></strong>
                <span className="muted"> · {s.category?.name} · {s.city}</span>
                <p className="muted">
                  {formatPrice(s.price)} · {formatDays(s.workingDays)} · {formatTime(s.startTime)} to {formatTime(s.endTime)}
                  {s.reviewCount > 0 && ` · ★ ${s.averageRating.toFixed(1)} (${s.reviewCount})`}
                </p>
              </div>
              <div className="row-actions">
                <Link to={`/services/${s._id}/edit`} className="btn btn-small">Edit</Link>
                <button type="button" className="btn btn-small btn-danger" disabled={busyId === s._id} onClick={() => remove(s)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
