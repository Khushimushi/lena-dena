import { imageUrl } from '../../api/images';

const CATEGORY_ICONS = {
  cameras: '📷',
  electronics: '🎮',
  tools: '🛠️',
  outdoor: '⛺',
  sports: '🏸',
  vehicles: '🚲',
  party: '🎉',
  music: '🎸',
  home: '🏠',
  fashion: '👗',
  books: '📚',
  other: '📦',
};

// Shows a stored photo, or a category icon when the listing has no photos.
export default function ItemImage({ imageId, category, alt = '', className = '' }) {
  if (!imageId) {
    return (
      <div className={`item-image item-image--placeholder ${className}`} aria-hidden="true">
        <span>{CATEGORY_ICONS[category] || '📦'}</span>
      </div>
    );
  }
  return <img className={`item-image ${className}`} src={imageUrl(imageId)} alt={alt} loading="lazy" />;
}
