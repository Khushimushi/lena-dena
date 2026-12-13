import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { fetchItems } from '../api/items';
import { useLoader } from '../hooks/useLoader';
import { useCategories } from '../hooks/useCategories';
import { useAuth } from '../hooks/useAuth';
import ItemCard from '../components/items/ItemCard';
import { FilterPanel, SearchBar } from '../components/items/ItemFilters';
import CategoryBar from '../components/items/CategoryBar';
import { SlidersHorizontal } from 'lucide-react';
import Pagination from '../components/ui/Pagination';
import Spinner from '../components/ui/Spinner';
import Alert from '../components/ui/Alert';

const FILTER_KEYS = ['q', 'category', 'city', 'minPrice', 'maxPrice', 'sort'];

export default function BrowsePage() {
  // The URL is the single source of truth for filters, so results are
  // shareable/bookmarkable and survive refresh and the Back button.
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = Object.fromEntries(FILTER_KEYS.map((key) => [key, searchParams.get(key) || '']));
  filters.sort ||= 'newest';
  const page = Number(searchParams.get('page')) || 1;

  const { categories, labelFor } = useCategories();
  const { isAuthenticated } = useAuth();
  const queryString = searchParams.toString();
  const [filtersOpen, setFiltersOpen] = useState(false); // price + sort panel
  // Shown on the Filters button: price and sort choices in effect.
  const panelCount = ['minPrice', 'maxPrice'].filter((key) => filters[key]).length + (filters.sort !== 'newest' ? 1 : 0);

  // Refetch whenever the URL's query string changes (empty values are never in it).
  const { data, error, loading } = useLoader(queryString, () =>
    fetchItems(Object.fromEntries(new URLSearchParams(queryString)))
  );
  const { items, pagination } = (!loading && data) || { items: [], pagination: null };

  // Write filters to the URL, dropping empty ones; any filter change resets to page 1.
  const applyFilters = (changes) => {
    const next = { ...filters, ...changes };
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) {
      if (value && !(key === 'sort' && value === 'newest')) params.set(key, value);
    }
    setSearchParams(params);
  };

  const goToPage = (nextPage) => {
    const params = new URLSearchParams(searchParams);
    params.set('page', nextPage);
    setSearchParams(params);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <section>
      <div className="hero">
        <h1>Rent what you need. Lend what you don&apos;t.</h1>
        <p>Cameras, tools, camping gear and more, from people near you.</p>
        <SearchBar
          key={queryString} // reset the typed fields when the URL changes (Back button, Clear)
          filters={filters}
          onApply={applyFilters}
        />
      </div>

      <div className="category-row">
        <CategoryBar categories={categories} value={filters.category} onSelect={(category) => applyFilters({ category })} />
        <button
          type="button"
          className="filters-button"
          aria-expanded={filtersOpen}
          aria-controls="more-filters"
          aria-label={panelCount > 0 ? `Filters, ${panelCount} active` : 'Filters'}
          onClick={() => setFiltersOpen((o) => !o)}
        >
          <SlidersHorizontal size={16} strokeWidth={2} aria-hidden="true" />
          <span>Filters</span>
          {panelCount > 0 && <span className="filters-button__count">{panelCount}</span>}
        </button>
      </div>
      {filtersOpen && (
        <FilterPanel key={queryString} filters={filters} onApply={applyFilters} onReset={() => setSearchParams({})} />
      )}

      <div className="results-header">
        {pagination && !loading && (
          <p className="text-muted">
            {pagination.total} {pagination.total === 1 ? 'item' : 'items'} found
          </p>
        )}
      </div>

      <Alert>{error}</Alert>
      {loading && <Spinner label="Finding items..." />}

      {!loading && !error && items.length === 0 && (
        <div className="empty-state card">
          <h2>No items match your search</h2>
          <p className="text-muted">Try a different keyword or clear some filters.</p>
          {isAuthenticated && (
            <Link to="/items/new" className="btn btn--primary">
              List an item
            </Link>
          )}
        </div>
      )}

      {!loading && items.length > 0 && (
        <>
          <div className="item-grid">
            {items.map((item) => (
              <ItemCard key={item._id} item={item} categoryLabel={labelFor(item.category)} />
            ))}
          </div>
          <Pagination page={page} pages={pagination.pages} onChange={goToPage} />
        </>
      )}
    </section>
  );
}
