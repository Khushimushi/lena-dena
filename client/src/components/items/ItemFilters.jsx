import { useState } from 'react';

const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
];

// Filter bar for the browse page.
// Text inputs (search, city, prices) apply on submit, so we don't send a
// request per keystroke; dropdowns apply immediately.
// `filters` comes from the URL; `onApply(partial)` updates the URL.
export default function ItemFilters({ filters, categories, onApply, onReset }) {
  // Local copies of the typed fields, seeded from the URL.
  // The parent passes key={...} so this resets when the URL changes elsewhere.
  const [text, setText] = useState({
    q: filters.q,
    city: filters.city,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
  });
  const [error, setError] = useState('');

  const handleText = (e) => setText({ ...text, [e.target.name]: e.target.value });

  const handleSubmit = (e) => {
    e.preventDefault();
    const { minPrice, maxPrice } = text;
    if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
      setError('Minimum price cannot be more than maximum price');
      return;
    }
    setError('');
    onApply(text);
  };

  const hasFilters = Object.entries(filters).some(([key, value]) => key !== 'sort' && value);

  return (
    <form className="filters card" onSubmit={handleSubmit} role="search">
      <div className="filters__search">
        <input
          type="search"
          name="q"
          placeholder="Search cameras, drills, tents..."
          aria-label="Search items"
          value={text.q}
          onChange={handleText}
        />
        <button type="submit" className="btn btn--primary">
          Search
        </button>
      </div>

      <div className="filters__row">
        <select
          aria-label="Category"
          value={filters.category}
          onChange={(e) => onApply({ ...text, category: e.target.value })}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <input name="city" placeholder="City" aria-label="City" value={text.city} onChange={handleText} />
        <input
          name="minPrice"
          type="number"
          min="0"
          placeholder="Min ₹/day"
          aria-label="Minimum price per day"
          value={text.minPrice}
          onChange={handleText}
        />
        <input
          name="maxPrice"
          type="number"
          min="0"
          placeholder="Max ₹/day"
          aria-label="Maximum price per day"
          value={text.maxPrice}
          onChange={handleText}
        />
        <select aria-label="Sort by" value={filters.sort} onChange={(e) => onApply({ ...text, sort: e.target.value })}>
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        {hasFilters && (
          <button type="button" className="btn btn--outline btn--sm" onClick={onReset}>
            Clear filters
          </button>
        )}
      </div>
      {error && <p className="text-error filters__error">{error}</p>}
    </form>
  );
}
