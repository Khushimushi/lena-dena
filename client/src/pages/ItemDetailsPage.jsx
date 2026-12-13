import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteItem, fetchItem, updateItem } from '../api/items';
import { useAction } from '../hooks/useAction';
import { useLoader } from '../hooks/useLoader';
import { useAuth } from '../hooks/useAuth';
import { useCategories } from '../hooks/useCategories';
import { CONDITION_LABELS, formatMonthYear, formatPrice } from '../utils/format';
import ItemImage from '../components/items/ItemImage';
import BookingPanel from '../components/bookings/BookingPanel';
import ItemReviews from '../components/reviews/ItemReviews';
import Spinner from '../components/ui/Spinner';
import Alert from '../components/ui/Alert';
import Avatar from '../components/ui/Avatar';

function Gallery({ item }) {
  const [active, setActive] = useState(0);
  const images = item.images || [];
  return (
    <div className="gallery">
      <ItemImage
        imageId={images[active]}
        category={item.category}
        alt={item.title}
        className="gallery__main"
      />
      {images.length > 1 && (
        <div className="gallery__thumbs">
          {images.map((imgId, index) => (
            <button
              key={imgId}
              type="button"
              className={`gallery__thumb ${index === active ? 'is-active' : ''}`}
              onClick={() => setActive(index)}
              aria-label={`Show photo ${index + 1}`}
            >
              <ItemImage imageId={imgId} category={item.category} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function OwnerActions({ item, onChange }) {
  const navigate = useNavigate();
  const { busy, error, run } = useAction();

  const toggleActive = () =>
    run(async () => {
      const updated = await updateItem(item._id, { isActive: !item.isActive });
      onChange({ ...item, isActive: updated.isActive });
    });

  const handleDelete = () =>
    run(
      async () => {
        await deleteItem(item._id);
        navigate('/', { replace: true });
      },
      { confirm: `Delete "${item.title}"? This cannot be undone.` }
    );

  return (
    <div className="card side-card">
      <p className="price-lg">
        {formatPrice(item.pricePerDay)}
        <small> / day</small>
      </p>
      <h2>Your listing</h2>
      <p className="text-muted">
        {item.isActive ? 'Visible to renters.' : 'Paused: hidden from search until you resume it.'}
      </p>
      <Alert>{error}</Alert>
      <div className="stack">
        <Link to={`/items/${item._id}/edit`} className="btn btn--primary btn--block">
          Edit listing
        </Link>
        <Link to="/bookings?view=owner" className="btn btn--outline btn--block">
          Booking requests
        </Link>
        <button type="button" className="btn btn--outline btn--block" onClick={toggleActive} disabled={busy}>
          {item.isActive ? 'Pause listing' : 'Resume listing'}
        </button>
        <button type="button" className="btn btn--danger btn--block" onClick={handleDelete} disabled={busy}>
          Delete
        </button>
      </div>
    </div>
  );
}

export default function ItemDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { labelFor } = useCategories();
  const { data, error, loading, setData: setItem } = useLoader(id, () => fetchItem(id));
  // Hide the previous item while the next one loads, so the page never shows stale data.
  // This also unmounts everything below (spinner), so the gallery, reviews and booking
  // panel always start fresh on another item.
  const item = loading ? null : data;

  if (error) {
    return (
      <div className="empty-state">
        <h1>Item unavailable</h1>
        <p className="text-muted">{error}</p>
        <Link to="/" className="btn btn--primary">
          Back to browsing
        </Link>
      </div>
    );
  }
  if (!item) return <Spinner label="Loading item..." />;

  const isOwner = user?._id === item.owner._id;

  return (
    <section>
      <Link to="/" className="back-link">
        ← Back to browsing
      </Link>

      {/* Three blocks in reading order: photos and title, then the booking panel, then the
          details. On wide screens the panel sits in a sticky right column beside both. */}
      <div className="details">
        <div className="details__lead">
          <Gallery item={item} />

          <div className="details__header">
            <span className="item-card__category">{labelFor(item.category)}</span>
            <h1>{item.title}</h1>
            <div className="details__tags">
              <span className="badge">{CONDITION_LABELS[item.condition]}</span>
              <span className="text-muted">📍 {item.city}</span>
              {item.ratingCount > 0 && (
                <span>
                  ★ {item.ratingAverage.toFixed(1)} ({item.ratingCount} {item.ratingCount === 1 ? 'review' : 'reviews'})
                </span>
              )}
              {!item.isActive && <span className="badge badge--muted">Paused</span>}
            </div>
          </div>
        </div>

        <aside className="details__side">
          {isOwner ? <OwnerActions item={item} onChange={setItem} /> : <BookingPanel item={item} />}
        </aside>

        <div className="details__more">
          <div className="card">
            <h2>About this item</h2>
            <p className="details__description">{item.description}</p>
          </div>

          <ItemReviews itemId={item._id} />

          <div className="card owner-card">
            <Avatar user={item.owner} size="md" />
            <div>
              <strong>{item.owner.name}</strong>
              <p className="text-muted">
                {item.owner.city ? `${item.owner.city} · ` : ''}Member since {formatMonthYear(item.owner.createdAt)}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
