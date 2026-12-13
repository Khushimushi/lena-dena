import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { fetchBookings, updateBookingStatus } from '../api/bookings';
import { getErrorMessage } from '../api/axios';
import { formatPrice } from '../utils/format';
import { formatRange, todayKey } from '../utils/dates';
import ItemImage from '../components/items/ItemImage';
import Spinner from '../components/ui/Spinner';
import Alert from '../components/ui/Alert';

const VIEWS = [
  { value: 'renter', label: 'My rentals' },
  { value: 'owner', label: 'Requests for my items' },
];
const STATUS_FILTERS = ['', 'pending', 'accepted', 'completed', 'rejected', 'cancelled'];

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

function BookingCard({ booking, view, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // The other party: owners see the renter, renters see the owner.
  const other = view === 'owner' ? booking.renter : booking.owner;
  const item = booking.item; // null if the listing was deleted later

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
          <span className={`status status--${booking.status}`}>{booking.status}</span>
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
        </div>
      </div>
    </article>
  );
}

export default function BookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get('view') === 'owner' ? 'owner' : 'renter';
  const status = STATUS_FILTERS.includes(searchParams.get('status')) ? searchParams.get('status') : '';
  const [reloadCount, setReloadCount] = useState(0);

  // Derived loading: the result remembers which request it answers.
  const key = `${view}|${status}|${reloadCount}`;
  const [result, setResult] = useState({ key: null, bookings: [], error: '' });
  const loading = result.key !== key;

  useEffect(() => {
    let ignore = false;
    fetchBookings({ role: view, status })
      .then((bookings) => !ignore && setResult({ key, bookings, error: '' }))
      .catch((err) => !ignore && setResult({ key, bookings: [], error: getErrorMessage(err) }));
    return () => {
      ignore = true;
    };
  }, [key, view, status]);

  const setParam = (name, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name === 'view') next.delete('status');
    setSearchParams(next);
  };

  // Accepting one request can auto-decline others, so reload the whole list.
  const reload = () => setReloadCount((n) => n + 1);

  return (
    <section>
      <h1>Bookings</h1>

      <div className="tabs" role="tablist">
        {VIEWS.map((v) => (
          <button
            key={v.value}
            type="button"
            role="tab"
            aria-selected={view === v.value}
            className={view === v.value ? 'is-active' : ''}
            onClick={() => setParam('view', v.value === 'renter' ? '' : v.value)}
          >
            {v.label}
          </button>
        ))}
      </div>

      <div className="chips">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s || 'all'}
            type="button"
            className={`chip ${status === s ? 'is-active' : ''}`}
            onClick={() => setParam('status', s)}
          >
            {s ? s.charAt(0).toUpperCase() + s.slice(1) : 'All'}
          </button>
        ))}
      </div>

      {loading ? (
        <Spinner label="Loading bookings..." />
      ) : result.error ? (
        <Alert>{result.error}</Alert>
      ) : result.bookings.length === 0 ? (
        <div className="empty-state">
          <p className="text-muted">
            {view === 'owner'
              ? 'No booking requests here yet.'
              : 'You have no bookings here yet. Find something to rent!'}
          </p>
          <Link to={view === 'owner' ? '/items/new' : '/'} className="btn btn--primary">
            {view === 'owner' ? 'List an item' : 'Browse items'}
          </Link>
        </div>
      ) : (
        <div className="booking-list">
          {result.bookings.map((b) => (
            <BookingCard key={b._id} booking={b} view={view} onChanged={reload} />
          ))}
        </div>
      )}
    </section>
  );
}
