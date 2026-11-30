import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import useFetch from '../hooks/useFetch.js';
import { createBooking, getErrorMessage, getSlots } from '../services/api.js';
import { formatDays, formatSlot, todayString } from '../utils/format.js';
import Alert from './Alert.jsx';
import Loader from './Loader.jsx';

// The booking box on the service detail page:  pick a date -> see free slots -> pick a slot -> send request
export default function BookingPanel({ service }) {
  const { user } = useAuth();
  const location = useLocation();

  const [date, setDate] = useState('');
  const [slot, setSlot] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const slots = useFetch(() => (date ? getSlots(service._id, date) : Promise.resolve(null)), [date, service._id]);

  // ----- who is looking at this panel? -----
  if (!user) {
    return (
      <div>
        <h3>Book this service</h3>
        <p className="muted">Working days: {formatDays(service.workingDays)}</p>
        <Link to="/login" state={{ from: location.pathname, message: 'Please log in to book a service.' }} className="btn btn-primary">
          Log in to book
        </Link>
        <p className="muted small-print">
          New here? <Link to="/register">Create an account</Link>
        </p>
      </div>
    );
  }
  if (user.role !== 'customer') {
    return (
      <div>
        <h3>Booking</h3>
        <p className="muted">Only customer accounts can book services. You are logged in as a {user.role}.</p>
      </div>
    );
  }

  const changeDate = (e) => {
    setDate(e.target.value);
    setSlot('');
    setError('');
    setSuccess('');
  };

  const submit = async () => {
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await createBooking({ service: service._id, date, timeSlot: slot, notes: notes.trim() });
      setSuccess(res.message);
      setSlot('');
      setNotes('');
    } catch (err) {
      setError(getErrorMessage(err));
      setSlot('');
    } finally {
      setSubmitting(false);
      slots.reload(); // always refresh, someone else may have taken the slot
    }
  };

  const slotData = slots.data?.data;

  return (
    <div>
      <h3>Book this service</h3>
      <p className="muted">Working days: {formatDays(service.workingDays)}</p>

      {success && (
        <Alert type="success" onClose={() => setSuccess('')}>
          {success} <Link to="/my-bookings">View my bookings</Link>
        </Alert>
      )}
      {error && <Alert type="error" onClose={() => setError('')}>{error}</Alert>}

      <div className="field">
        <label htmlFor="booking-date">Choose a date</label>
        <input id="booking-date" type="date" min={todayString()} value={date} onChange={changeDate} />
      </div>

      {date && slots.loading && <Loader label="Checking availability…" />}
      {date && slots.error && <Alert type="error" onRetry={slots.reload}>{slots.error}</Alert>}

      {slotData && slotData.slots.length === 0 && <p className="muted">{slots.data.message}. Please choose another date.</p>}

      {slotData && slotData.slots.length > 0 && (
        <>
          <p className="label-like">Available time slots</p>
          <div className="slot-grid">
            {slotData.slots.map((s) => (
              <button
                key={s.timeSlot}
                type="button"
                className={`slot ${slot === s.timeSlot ? 'on' : ''}`}
                disabled={!s.available}
                aria-pressed={slot === s.timeSlot}
                title={s.available ? 'Available' : s.reason === 'booked' ? 'Already booked' : 'This time has already passed'}
                onClick={() => setSlot(s.timeSlot)}
              >
                {formatSlot(s.timeSlot)}
                {!s.available && <small>{s.reason === 'booked' ? 'Booked' : 'Passed'}</small>}
              </button>
            ))}
          </div>

          <div className="field">
            <label htmlFor="booking-notes">Notes for the provider (optional)</label>
            <textarea id="booking-notes" rows="2" maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Address details, special requests…" />
          </div>
          <button type="button" className="btn btn-primary" disabled={!slot || submitting} onClick={submit}>
            {submitting ? 'Sending request…' : 'Request booking'}
          </button>
          {!slot && <p className="muted small-print">Choose a slot to continue.</p>}
        </>
      )}
    </div>
  );
}
