import { useState } from 'react';
import { createReview } from '../../api/reviews';
import { getErrorMessage } from '../../api/axios';
import { StarInput } from '../ui/StarRating';
import Alert from '../ui/Alert';

// Inline form shown on a completed rental: pick stars, optionally say why.
export default function ReviewForm({ bookingId, onDone, onCancel }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!rating) {
      setError('Please choose a star rating.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await createReview({ bookingId, rating, comment: comment.trim() || undefined });
      onDone();
    } catch (err) {
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <form className="review-form" onSubmit={handleSubmit}>
      <StarInput
        value={rating}
        onChange={(n) => {
          setRating(n);
          setError('');
        }}
        name={`rating-${bookingId}`}
      />
      <div className="form-field">
        <label htmlFor={`comment-${bookingId}`}>Your review (optional)</label>
        <textarea
          id={`comment-${bookingId}`}
          rows={3}
          maxLength={1000}
          placeholder="How was the item? Was it as described?"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </div>
      <Alert>{error}</Alert>
      <div className="booking-card__actions">
        <button type="submit" className="btn btn--primary btn--sm" disabled={submitting}>
          {submitting ? 'Posting...' : 'Post review'}
        </button>
        <button type="button" className="btn btn--outline btn--sm" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
      </div>
    </form>
  );
}
