const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

// 1500 -> "₹1,500"
export function formatPrice(amount) {
  return inr.format(amount ?? 0);
}

// "2026-12-13T..." -> "13 Dec 2026"
export function formatDate(value) {
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatMonthYear(value) {
  return new Date(value).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export const CONDITION_LABELS = {
  new: 'New',
  'like-new': 'Like new',
  good: 'Good',
  fair: 'Fair',
};
