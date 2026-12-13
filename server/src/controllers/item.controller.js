import { Item } from '../models/Item.js';
import { Booking, ACTIVE_STATUSES } from '../models/Booking.js';
import { Review } from '../models/Review.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { assertImagesBelongTo, deleteImages } from '../services/image.service.js';
import { CATEGORIES, CONDITIONS } from '../constants/categories.js';
import { SORT_OPTIONS } from '../validators/item.validators.js';
import { pageInfo, skipFor } from '../utils/pagination.js';

// Owner fields shown next to a listing (never email/phone).
const OWNER_PUBLIC_FIELDS = 'name city avatarUrl createdAt';

// Loads an item and checks the current user owns it. Used by update/delete.
async function findOwnedItem(itemId, user) {
  const item = await Item.findById(itemId);
  if (!item) throw ApiError.notFound('Item not found');
  if (!item.owner.equals(user._id)) throw ApiError.forbidden('Only the owner can change this listing');
  return item;
}

// GET /api/items/categories
export function getCategories(req, res) {
  res.json({ success: true, data: { categories: CATEGORIES, conditions: CONDITIONS } });
}

// GET /api/items?q=&category=&city=&minPrice=&maxPrice=&sort=&page=&limit=
export async function listItems(req, res) {
  const { q, category, city, minPrice, maxPrice, sort } = req.validatedQuery;

  // Build the MongoDB filter only from the filters the user actually set.
  const filter = { isActive: true };
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ title: pattern }, { description: pattern }];
  }
  if (category) filter.category = category;
  if (city) filter.city = new RegExp(escapeRegex(city), 'i');
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.pricePerDay = {};
    if (minPrice !== undefined) filter.pricePerDay.$gte = minPrice;
    if (maxPrice !== undefined) filter.pricePerDay.$lte = maxPrice;
  }

  // Run the page query and the total count in parallel.
  const [items, total] = await Promise.all([
    Item.find(filter)
      .sort(SORT_OPTIONS[sort])
      .skip(skipFor(req.validatedQuery))
      .limit(req.validatedQuery.limit)
      .populate('owner', OWNER_PUBLIC_FIELDS)
      .select('-__v -bookingVersion')
      .lean(), // plain objects: faster for read-only lists
    Item.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: {
      items,
      pagination: pageInfo(req.validatedQuery, total),
    },
  });
}

// GET /api/items/mine  (protected) - the owner's listings, including paused ones
export async function listMyItems(req, res) {
  const items = await Item.find({ owner: req.user._id }).sort({ createdAt: -1 }).select('-__v -bookingVersion').lean();
  res.json({ success: true, data: { items } });
}

// GET /api/items/:id  (public; paused listings are visible to their owner only)
export async function getItem(req, res) {
  const item = await Item.findById(req.params.id).populate('owner', OWNER_PUBLIC_FIELDS);
  const isOwner = item && req.user && item.owner._id.equals(req.user._id);
  if (!item || (!item.isActive && !isOwner)) throw ApiError.notFound('Item not found');

  res.json({ success: true, data: { item } });
}

// POST /api/items  (protected)
export async function createItem(req, res) {
  await assertImagesBelongTo(req.body.images, req.user._id);
  const item = await Item.create({ ...req.body, owner: req.user._id });
  res.status(201).json({ success: true, data: { item } });
}

// PATCH /api/items/:id  (owner only)
export async function updateItem(req, res) {
  const item = await findOwnedItem(req.params.id, req.user);

  let removedImages = [];
  if (req.body.images) {
    await assertImagesBelongTo(req.body.images, req.user._id);
    const kept = new Set(req.body.images.map(String));
    removedImages = item.images.filter((id) => !kept.has(String(id)));
  }

  // req.body holds only validated item fields (no owner, no ratings).
  Object.assign(item, req.body);
  await item.save();
  await deleteImages(removedImages); // after a successful save, never before

  res.json({ success: true, data: { item } });
}

// DELETE /api/items/:id  (owner only)
export async function deleteItem(req, res) {
  const item = await findOwnedItem(req.params.id, req.user);

  // Don't pull a listing out from under renters who are waiting or booked.
  // Finished bookings keep the item's title as a snapshot, so history survives.
  const active = await Booking.exists({ item: item._id, status: { $in: ACTIVE_STATUSES } });
  if (active) {
    throw ApiError.conflict('This item has pending or upcoming bookings. Pause the listing instead, or resolve the bookings first.');
  }

  await item.deleteOne();
  await deleteImages(item.images);
  await Review.deleteMany({ item: item._id }); // nothing can show them once the listing is gone
  res.json({ success: true, data: { id: item._id } });
}
