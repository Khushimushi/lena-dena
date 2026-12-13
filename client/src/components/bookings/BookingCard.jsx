import { useState } from 'react';
import { Link } from 'react-router-dom';
import { updateBookingStatus } from '../../api/bookings';
import { getErrorMessage } from '../../api/axios';
import { formatPrice } from '../../utils/format';
import { formatRange, todayKey } from '../../utils/dates';
import ItemImage from '../items/ItemImage';
import Alert from '../ui/Alert';
import ReviewForm from '../reviews/ReviewForm';

// Which buttons each side sees. Mirrors the server's TRANSITIONS table, which
// has the final say: hiding a button is a convenience, not the security check.
function actionsFor(booking, view) {
  const started = booking.startDate <= todayKey();
  if (view === 'owner') {
    if (booking.status === 'pending') {
      return [
        { status: 'accepted', label: 'Accept', className: 'btn--primary' },
        { status: 'rejected', label: 'Decline', className: 'btn--outline', confirm: 'Decline this request?' },
      ];
    }
    if (booking.status === 'accepted') {
      return started
        ? [{ status: 'completed', label: 'Mark as returned', className: 'btn--primary' }]
        : [{ status: 'cancelled', label: 'Cancel booking', className: 'btn--outline', confirm: 'Cancel this accepted booking? The renter will lose these dates.' }];
    }
  } else {
    if (booking.status === 'pending') {
      return [{ status: 'cancelled', label: 'Cancel request', className: 'btn--outline', confirm: 'Cancel this request?' }];
    }
    if (booking.status === 'accepted' && !started) {
      return [{ status: 'cancelled', label: 'Cancel booking', className: 'btn--outline', confirm: 'Cancel this booking?' }];
    }
  }
  return [];
}

// One booking with the actions available to the current user.
// view: 'owner' (I own the item) or 'renter' (I'm renting it).
export default function BookingCard({ booking, view, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // The other party: owners see the renter, renters see the owner.
  const other = view === 'owner' ? booking.renter : booking.owner;
  const item = booking.item; // null if the listing was deleted later
  const [reviewing, setReviewing] = useState(false);
  // Renters review completed rentals once, while the listing still exists.
  const canReview = view === 'renter' && booking.status === 'completed' && !booking.reviewed && item;

  const act = async ({ status, confirm }) => {
    if (confirm && !window.confirm(confirm)) return;
    setBusy(true);
    setError('');
    try {
      await updateBookingStatus(booking._id, status);
      onChanged();
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  };

  const title = item ? <Link to={`/items/${item._id}`}>{booking.itemTitle}</Link> : booking.itemTitle;

  return (
    <article className="card booking-card">
      <div className="booking-card__thumb">
        <ItemImage imageId={item?.images?.[0]} category={item?.category} alt="" />
      </div>
      <div>
        <div className="booking-card__top">
          <h3>{title}</h3>
          <span>
            {booking.status === 'accepted' && booking.endDate < todayKey() && (
              <span className="status status--overdue">overdue</span>
            )}{' '}
            <span className={`status status--${booking.status}`}>{booking.status}</span>
          </span>
        </div>

        <div className="booking-card__meta">
          <span>📅 {formatRange(booking.startDate, booking.endDate)}</span>
          <span>
            {booking.days} {booking.days === 1 ? 'day' : 'days'} × {formatPrice(booking.pricePerDay)} ={' '}
            <strong>{formatPrice(booking.totalPrice)}</strong>
          </span>
          <span className="text-muted">
            {view === 'owner' ? 'Renter' : 'Owner'}: {other?.name ?? 'Deleted user'}
          </span>
        </div>

        {booking.message && (
          <p className="booking-card__message">
            <span className="text-muted">Message: </span>
            {booking.message}
          </p>
        )}

        {/* The server only includes contact details once a booking is accepted. */}
        {other?.email && (
          <p className="booking-card__contact">
            Contact {other.name.split(' ')[0]}: <a href={`mailto:${other.email}`}>{other.email}</a>
            {other.phone && ` · ${other.phone}`}
          </p>
        )}

        <Alert>{error}</Alert>
        {reviewing ? (
          <ReviewForm bookingId={booking._id} onDone={onChanged} onCancel={() => setReviewing(false)} />
        ) : (
          <div className="booking-card__actions">
            {actionsFor(booking, view).map((action) => (
              <button
                key={action.status}
                type="button"
                className={`btn btn--sm ${action.className}`}
                disabled={busy}
                onClick={() => act(action)}
              >
                {action.label}
              </button>
            ))}
            {canReview && (
              <button type="button" className="btn btn--primary btn--sm" onClick={() => setReviewing(true)}>
                ★ Leave a review
              </button>
            )}
            {view === 'renter' && booking.reviewed && <span className="text-muted">✓ You reviewed this rental</span>}
          </div>
        )}
      </div>
    </article>
  );
}
