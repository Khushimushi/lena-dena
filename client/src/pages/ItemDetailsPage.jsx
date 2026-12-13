import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteItem, fetchItem, updateItem } from '../api/items';
import { getErrorMessage } from '../api/axios';
import { useAuth } from '../hooks/useAuth';
import { useCategories } from '../hooks/useCategories';
import { CONDITION_LABELS, formatMonthYear, formatPrice } from '../utils/format';
import ItemImage from '../components/items/ItemImage';
import Spinner from '../components/ui/Spinner';
import Alert from '../components/ui/Alert';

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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const toggleActive = async () => {
    setBusy(true);
    setError('');
    try {
      const updated = await updateItem(item._id, { isActive: !item.isActive });
      onChange({ ...item, isActive: updated.isActive });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    setBusy(true);
    try {
      await deleteItem(item._id);
      navigate('/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <div className="card side-card">
      <h2>Your listing</h2>
      <p className="text-muted">
        {item.isActive ? 'Visible to renters.' : 'Paused: hidden from search until you resume it.'}
      </p>
      <Alert>{error}</Alert>
      <div className="stack">
        <Link to={`/items/${item._id}/edit`} className="btn btn--primary btn--block">
          Edit listing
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

function RentPanel({ item }) {
  const { isAuthenticated } = useAuth();
  return (
    <div className="card side-card">
      <p className="price-lg">
        {formatPrice(item.pricePerDay)}
        <small> / day</small>
      </p>
      {isAuthenticated ? (
        <p className="text-muted">Date selection and booking requests are coming in the next milestone.</p>
      ) : (
        <Link to="/login" state={{ from: { pathname: `/items/${item._id}` } }} className="btn btn--primary btn--block">
          Log in to rent
        </Link>
      )}
    </div>
  );
}

export default function ItemDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { labelFor } = useCategories();
  // Same pattern as BrowsePage: the stored result remembers which id it's for,
  // so navigating to another item shows the spinner instead of stale data.
  const [state, setState] = useState({ id: null, item: null, error: '' });
  const isCurrent = state.id === id;
  const item = isCurrent ? state.item : null;
  const error = isCurrent ? state.error : '';
  const setItem = (next) => setState((prev) => ({ ...prev, item: next }));

  useEffect(() => {
    let ignore = false;
    fetchItem(id)
      .then((data) => !ignore && setState({ id, item: data, error: '' }))
      .catch((err) => !ignore && setState({ id, item: null, error: getErrorMessage(err) }));
    return () => {
      ignore = true;
    };
  }, [id]);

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

      <div className="details">
        <div className="details__main">
          <Gallery key={item._id} item={item} />

          <div className="details__header">
            <span className="item-card__category">{labelFor(item.category)}</span>
            <h1>{item.title}</h1>
            <div className="details__tags">
              <span className="badge">{CONDITION_LABELS[item.condition]}</span>
              <span className="text-muted">📍 {item.city}</span>
              {item.ratingCount > 0 && (
                <span>
                  ★ {item.ratingAverage.toFixed(1)} ({item.ratingCount} reviews)
                </span>
              )}
              {!item.isActive && <span className="badge badge--muted">Paused</span>}
            </div>
          </div>

          <div className="card">
            <h2>About this item</h2>
            <p className="details__description">{item.description}</p>
          </div>

          <div className="card owner-card">
            <div className="avatar avatar--md">
              {item.owner.avatarUrl ? <img src={item.owner.avatarUrl} alt="" /> : item.owner.name.charAt(0)}
            </div>
            <div>
              <strong>{item.owner.name}</strong>
              <p className="text-muted">
                {item.owner.city ? `${item.owner.city} · ` : ''}Member since {formatMonthYear(item.owner.createdAt)}
              </p>
            </div>
          </div>
        </div>

        <aside className="details__side">
          {isOwner ? <OwnerActions item={item} onChange={setItem} /> : <RentPanel item={item} />}
        </aside>
      </div>
    </section>
  );
}
