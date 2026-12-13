import { Link } from 'react-router-dom';
import ItemImage from './ItemImage';
import { formatPrice } from '../../utils/format';

export default function ItemCard({ item, categoryLabel }) {
  return (
    <Link to={`/items/${item._id}`} className="item-card">
      <div className="item-card__media">
        <ItemImage imageId={item.images?.[0]} category={item.category} alt={item.title} />
        {!item.isActive && <span className="badge badge--muted item-card__badge">Paused</span>}
      </div>
      <div className="item-card__body">
        <span className="item-card__category">{categoryLabel}</span>
        <h3 className="item-card__title">{item.title}</h3>
        <div className="item-card__meta">
          <span className="item-card__price">
            {formatPrice(item.pricePerDay)}
            <small>/day</small>
          </span>
          <span className="text-muted">📍 {item.city}</span>
        </div>
        {item.ratingCount > 0 && (
          <span className="item-card__rating">
            ★ {item.ratingAverage.toFixed(1)} <span className="text-muted">({item.ratingCount})</span>
          </span>
        )}
      </div>
    </Link>
  );
}
