import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { createBooking, fetchAvailability } from '../../api/bookings';
import { getErrorMessage } from '../../api/axios';
import { useAuth } from '../../hooks/useAuth';
import { daysInclusive, formatRange } from '../../utils/dates';
import { formatPrice } from '../../utils/format';
import AvailabilityCalendar from './AvailabilityCalendar';
import Alert from '../ui/Alert';

// Right-hand panel on an item page for renters: pick dates, see the price, send a request.
export default function BookingPanel({ item }) {
  const { isAuthenticated } = useAuth();
  const [booked, setBooked] = useState([]);
  const [range, setRange] = useState({ start: null, end: null });
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(null); // the created booking

  const loadAvailability = useCallback(
    () =>
      fetchAvailability(item._id)
        .then(setBooked)
        .catch(() => {}), // the calendar still works; the server re-checks dates anyway
    [item._id]
  );

  useEffect(() => {
    loadAvailability();
  }, [loadAvailability]);

  // Preview only: the server calculates the real total from its own copy of the price.
  const days = range.start && range.end ? daysInclusive(range.start, range.end) : 0;
  const total = days * item.pricePerDay;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const booking = await createBooking({
        itemId: item._id,
        startDate: range.start,
        endDate: range.end,
        message: message.trim() || undefined,
      });
      setSent(booking);
    } catch (err) {
      setError(getErrorMessage(err));
      // Someone may have just booked these dates: refresh the calendar.
      if (err.response?.status === 409) {
        loadAvailability();
        setRange({ start: null, end: null });
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <div className="card side-card">
        <h2>Request sent ✓</h2>
        <p>
          {formatRange(sent.startDate, sent.endDate)} · {sent.days} {sent.days === 1 ? 'day' : 'days'} ·{' '}
          <strong>{formatPrice(sent.totalPrice)}</strong>
        </p>
        <p className="text-muted">The owner will accept or decline your request. You can track it in your bookings.</p>
        <Link to="/bookings" className="btn btn--primary btn--block">
          View my bookings
        </Link>
      </div>
    );
  }

  return (
    <form className="card side-card booking-panel" onSubmit={handleSubmit}>
      <p className="price-lg">
        {formatPrice(item.pricePerDay)}
        <small> / day</small>
      </p>

      <AvailabilityCalendar booked={booked} start={range.start} end={range.end} onChange={setRange} />

      {range.start && (
        <div className="booking-summary">
          <div>
            <span className="text-muted">Dates</span>
            <span>{range.end ? formatRange(range.start, range.end) : `${formatRange(range.start, range.start)} → pick an end date`}</span>
          </div>
          {days > 0 && (
            <>
              <div>
                <span className="text-muted">
                  {formatPrice(item.pricePerDay)} × {days} {days === 1 ? 'day' : 'days'}
                </span>
                <span>{formatPrice(total)}</span>
              </div>
              <div className="booking-summary__total">
                <span>Total</span>
                <span>{formatPrice(total)}</span>
              </div>
            </>
          )}
        </div>
      )}

      {isAuthenticated ? (
        <>
          {days > 0 && (
            <div className="form-field">
              <label htmlFor="booking-message">Message to the owner (optional)</label>
              <textarea
                id="booking-message"
                rows={2}
                maxLength={500}
                placeholder="What do you need it for? Pickup time?"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>
          )}
          <Alert>{error}</Alert>
          <button type="submit" className="btn btn--primary btn--block" disabled={!days || submitting}>
            {submitting ? 'Sending request...' : days ? 'Request to book' : 'Select your dates'}
          </button>
          <p className="text-muted booking-panel__note">You won&apos;t be charged until the owner accepts.</p>
        </>
      ) : (
        <Link to="/login" state={{ from: { pathname: `/items/${item._id}` } }} className="btn btn--primary btn--block">
          Log in to request these dates
        </Link>
      )}
    </form>
  );
}
