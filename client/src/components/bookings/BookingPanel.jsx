import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { createBooking, fetchAvailability } from '../../api/bookings';
import { useAction } from '../../hooks/useAction';
import { useAuth } from '../../hooks/useAuth';
import { daysInclusive, formatRange, todayKey } from '../../utils/dates';
import { formatPrice } from '../../utils/format';
import AvailabilityCalendar from './AvailabilityCalendar';
import Alert from '../ui/Alert';
import { Check } from 'lucide-react';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

// Dates from the URL, if they make sense: real day keys, not in the past, end after start.
function readRange(params) {
  const start = params.get('start');
  const end = params.get('end');
  if (!DATE_KEY.test(start ?? '') || start < todayKey()) return { start: null, end: null };
  return { start, end: DATE_KEY.test(end ?? '') && end >= start ? end : null };
}

// Right-hand panel on an item page for renters: pick dates, see the price, send a request.
export default function BookingPanel({ item }) {
  const { isAuthenticated } = useAuth();
  const [booked, setBooked] = useState([]);
  const location = useLocation();
  // The chosen dates live in the URL (?start=&end=), so they survive logging in,
  // a refresh, and sharing the link. Anything malformed or in the past is ignored.
  const [searchParams, setSearchParams] = useSearchParams();
  const range = readRange(searchParams);
  const setRange = ({ start, end }) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries({ start, end })) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setSearchParams(next, { replace: true });
  };
  const [message, setMessage] = useState('');
  const { busy: submitting, error, run } = useAction();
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

  const handleSubmit = (e) => {
    e.preventDefault();
    run(async () => {
      try {
        const booking = await createBooking({
          itemId: item._id,
          startDate: range.start,
          endDate: range.end,
          message: message.trim() || undefined,
        });
        setSent(booking);
      } catch (err) {
        // Someone may have just booked these dates: refresh the calendar.
        if (err.response?.status === 409) {
          loadAvailability();
          setRange({ start: null, end: null });
        }
        throw err; // useAction shows the message
      }
    });
  };

  if (sent) {
    return (
      <div className="card side-card">
        <h2 className="booking-panel__sent">
          <Check size={20} strokeWidth={2.5} aria-hidden="true" />
          Request sent
        </h2>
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
        <small> day</small>
      </p>

      <AvailabilityCalendar booked={booked} start={range.start} end={range.end} onChange={setRange} />

      {range.start && (
        <div className="booking-summary">
          <div>
            <span className="text-muted">Dates</span>
            <span>{range.end ? formatRange(range.start, range.end) : `${formatRange(range.start, range.start)}, now pick an end date`}</span>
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
        </>
      ) : (
        <Link to="/login" state={{ from: location }} className="btn btn--primary btn--block">
          Log in to request these dates
        </Link>
      )}
      <p className="text-muted booking-panel__note">
        Nothing is paid online. You settle payment and any deposit with the owner at pickup.
      </p>
    </form>
  );
}
