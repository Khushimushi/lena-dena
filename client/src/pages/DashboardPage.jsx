import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchDashboard } from '../api/dashboard';
import { updateItem } from '../api/items';
import { getErrorMessage } from '../api/axios';
import { useAuth } from '../hooks/useAuth';
import { formatPrice } from '../utils/format';
import BookingCard from '../components/bookings/BookingCard';
import ItemImage from '../components/items/ItemImage';
import Spinner from '../components/ui/Spinner';
import Alert from '../components/ui/Alert';

function StatCard({ label, value, hint, to }) {
  const body = (
    <>
      <span className="stat__value">{value}</span>
      <span className="stat__label">{label}</span>
      {hint && <span className="stat__hint">{hint}</span>}
    </>
  );
  return to ? (
    <Link to={to} className="card stat stat--link">
      {body}
    </Link>
  ) : (
    <div className="card stat">{body}</div>
  );
}

// A titled list of bookings; renders nothing when empty unless `empty` text is given.
function BookingSection({ title, bookings, view, onChanged, empty, moreLink }) {
  if (bookings.length === 0 && !empty) return null;
  return (
    <section className="dash-section">
      <div className="dash-section__head">
        <h2>{title}</h2>
        {moreLink && bookings.length > 0 && <Link to={moreLink}>See all →</Link>}
      </div>
      {bookings.length === 0 ? (
        <p className="text-muted">{empty}</p>
      ) : (
        <div className="booking-list">
          {bookings.map((b) => (
            <BookingCard key={b._id} booking={b} view={view} onChanged={onChanged} />
          ))}
        </div>
      )}
    </section>
  );
}

function ListingsTable({ listings, onChanged }) {
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  const toggleActive = async (item) => {
    setBusyId(item._id);
    setError('');
    try {
      await updateItem(item._id, { isActive: !item.isActive });
      onChanged();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  if (listings.length === 0) {
    return (
      <div className="card empty-inline">
        <p className="text-muted">You haven&apos;t listed anything yet. Earn from things you rarely use.</p>
        <Link to="/items/new" className="btn btn--primary btn--sm">
          List an item
        </Link>
      </div>
    );
  }

  return (
    <div className="card table-card">
      <Alert>{error}</Alert>
      <table className="listings-table">
        <thead>
          <tr>
            <th>Listing</th>
            <th>Price / day</th>
            <th>Pending</th>
            <th>Upcoming</th>
            <th>Earned</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {listings.map((item) => (
            <tr key={item._id} className={item.isActive ? '' : 'is-paused'}>
              <td>
                <Link to={`/items/${item._id}`} className="listing-cell">
                  <span className="listing-cell__thumb">
                    <ItemImage imageId={item.images?.[0]} category={item.category} />
                  </span>
                  <span>
                    <strong>{item.title}</strong>
                    {!item.isActive && <span className="badge badge--muted">Paused</span>}
                  </span>
                </Link>
              </td>
              <td data-label="Price / day">{formatPrice(item.pricePerDay)}</td>
              <td data-label="Pending">
                {item.stats.pending > 0 ? (
                  <Link to="/bookings?view=owner&status=pending" className="count-pill">
                    {item.stats.pending}
                  </Link>
                ) : (
                  0
                )}
              </td>
              <td data-label="Upcoming">{item.stats.upcoming}</td>
              <td data-label="Earned">{formatPrice(item.stats.earned)}</td>
              <td>
                {/* flex goes on an inner div: display:flex on a <td> breaks the table layout */}
                <div className="listings-table__actions">
                  <Link to={`/items/${item._id}/edit`} className="btn btn--outline btn--sm">
                    Edit
                  </Link>
                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    disabled={busyId === item._id}
                    onClick={() => toggleActive(item)}
                  >
                    {item.isActive ? 'Pause' : 'Resume'}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [reloadCount, setReloadCount] = useState(0);
  // Derived loading (same pattern as the other pages): the result remembers which load it answers.
  const [result, setResult] = useState({ key: -1, data: null, error: '' });
  const loading = result.key !== reloadCount;

  useEffect(() => {
    let ignore = false;
    fetchDashboard()
      .then((data) => !ignore && setResult({ key: reloadCount, data, error: '' }))
      .catch((err) => !ignore && setResult({ key: reloadCount, data: null, error: getErrorMessage(err) }));
    return () => {
      ignore = true;
    };
  }, [reloadCount]);

  // Any action (accept, mark returned, pause...) changes several numbers: reload everything.
  const reload = () => setReloadCount((n) => n + 1);

  // Keep showing the previous data while reloading, so the page doesn't flash.
  const data = result.data;
  if (!data) {
    return result.error && !loading ? <Alert>{result.error}</Alert> : <Spinner label="Loading your dashboard..." />;
  }

  const { owner, renter } = data.stats;
  const firstName = user.name.split(' ')[0];

  return (
    <div className={`dashboard ${loading ? 'is-refreshing' : ''}`}>
      <div className="dash-header">
        <div>
          <h1>Hi, {firstName} 👋</h1>
          <p className="text-muted">Here&apos;s what&apos;s happening with your rentals.</p>
        </div>
        <Link to="/items/new" className="btn btn--primary">
          + List an item
        </Link>
      </div>

      <div className="stats-grid">
        <StatCard
          label="Requests to answer"
          value={owner.pendingRequests}
          to="/bookings?view=owner&status=pending"
        />
        <StatCard label="Upcoming bookings" value={owner.upcomingBookings} hint="on your items" />
        <StatCard label="Earned" value={formatPrice(owner.earned)} hint={`${formatPrice(owner.expected)} more confirmed`} />
        <StatCard
          label="Your upcoming rentals"
          value={renter.upcomingRentals}
          hint={renter.pendingRequests ? `${renter.pendingRequests} awaiting reply` : null}
          to="/bookings"
        />
      </div>

      <BookingSection
        title="Needs your response"
        bookings={data.needsResponse}
        view="owner"
        onChanged={reload}
        moreLink="/bookings?view=owner&status=pending"
      />
      <BookingSection title="Out on rent" bookings={data.outOnRent} view="owner" onChanged={reload} />
      <BookingSection
        title="Your upcoming rentals"
        bookings={data.upcomingRentals}
        view="renter"
        onChanged={reload}
        moreLink="/bookings"
        empty="Nothing booked yet."
      />

      <section className="dash-section">
        <div className="dash-section__head">
          <h2>
            Your listings{' '}
            <span className="text-muted dash-count">
              {owner.activeListings} active / {owner.listings}
            </span>
          </h2>
        </div>
        <ListingsTable listings={data.listings} onChanged={reload} />
      </section>
    </div>
  );
}
