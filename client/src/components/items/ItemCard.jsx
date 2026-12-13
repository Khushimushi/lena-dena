import { Link } from 'react-router-dom';
import { MapPin, Star } from 'lucide-react';
import ItemImage from './ItemImage';
import { formatPrice } from '../../utils/format';

// A listing in the browse grid: photo first, then title and rating, place and
// category, and the price per day.
export default function ItemCard({ item, categoryLabel }) {
  return (
    <Link to={`/items/${item._id}`} className="item-card">
      <div className="item-card__media">
        <ItemImage imageId={item.images?.[0]} category={item.category} alt="" />
        {!item.isActive && <span className="badge badge--muted item-card__badge">Paused</span>}
      </div>
      <div className="item-card__body">
        <div className="item-card__top">
          <h3 className="item-card__title">{item.title}</h3>
          {item.ratingCount > 0 && (
            <span
              className="item-card__rating"
              aria-label={`Rated ${item.ratingAverage.toFixed(1)} out of 5 from ${item.ratingCount} ${item.ratingCount === 1 ? 'review' : 'reviews'}`}
            >
              <Star size={13} fill="currentColor" strokeWidth={0} aria-hidden="true" />
              {item.ratingAverage.toFixed(1)}
            </span>
          )}
        </div>
        <p className="item-card__place">
          <MapPin size={14} strokeWidth={2} aria-hidden="true" />
          {item.city} · {categoryLabel}
        </p>
        <p className="item-card__price">
          <strong>{formatPrice(item.pricePerDay)}</strong> day
        </p>
      </div>
    </Link>
  );
}
