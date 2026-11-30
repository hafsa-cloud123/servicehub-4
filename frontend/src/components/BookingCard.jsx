import { Link } from 'react-router-dom';
import { formatDate, formatPrice, formatSlot } from '../utils/format.js';
import StatusBadge from './StatusBadge.jsx';

// One booking in a list. `actions` is whatever buttons the page wants to show (cancel, confirm ...).
// `viewer` is "customer" or "provider": it decides which person is shown.
export default function BookingCard({ booking, viewer, actions, children }) {
  const other = viewer === 'provider' ? booking.customer : booking.provider;
  return (
    <article className="card booking-card">
      <div className="booking-top">
        <div>
          <h3>
            {booking.service ? <Link to={`/services/${booking.service._id}`}>{booking.service.title}</Link> : 'Service removed'}
          </h3>
          <p className="muted">
            {formatDate(booking.date)} · {formatSlot(booking.timeSlot)}
          </p>
        </div>
        <StatusBadge status={booking.status} />
      </div>

      <dl className="booking-meta">
        <div>
          <dt>{viewer === 'provider' ? 'Customer' : 'Provider'}</dt>
          <dd>{other?.name}</dd>
        </div>
        {other?.phone && (
          <div>
            <dt>Phone</dt>
            <dd>{other.phone}</dd>
          </div>
        )}
        {viewer === 'provider' && booking.customer?.email && (
          <div>
            <dt>Email</dt>
            <dd>{booking.customer.email}</dd>
          </div>
        )}
        <div>
          <dt>Price</dt>
          <dd className="price-small">{formatPrice(booking.price)}</dd>
        </div>
      </dl>
      {booking.notes && <p className="booking-notes">“{booking.notes}”</p>}

      {actions && <div className="booking-actions">{actions}</div>}
      {children}
    </article>
  );
}
