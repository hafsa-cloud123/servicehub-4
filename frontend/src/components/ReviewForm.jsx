import { useState } from 'react';
import { createReview, getErrorMessage } from '../services/api.js';
import Alert from './Alert.jsx';

// Star picker + comment. Shown on a completed booking that has no review yet.
export default function ReviewForm({ bookingId, onDone }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (rating < 1) {
      setError('Please choose a rating from 1 to 5 stars.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await createReview({ booking: bookingId, rating, comment: comment.trim() });
      onDone();
    } catch (err) {
      setError(getErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form className="review-form" onSubmit={submit} noValidate>
      {error && <Alert type="error">{error}</Alert>}
      <div className="star-picker" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} className={n <= rating ? 'on' : ''} onClick={() => setRating(n)}>
            ★
          </button>
        ))}
      </div>
      <div className="field">
        <label htmlFor={`comment-${bookingId}`}>Comment (optional)</label>
        <textarea id={`comment-${bookingId}`} rows="3" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="How was the service?" />
      </div>
      <button type="submit" className="btn btn-primary btn-small" disabled={saving}>{saving ? 'Sending…' : 'Submit review'}</button>
    </form>
  );
}
