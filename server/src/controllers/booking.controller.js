import { Booking } from '../models/Booking.js';
import { Item } from '../models/Item.js';
import { ApiError } from '../utils/ApiError.js';
import { toDateOnlyString, todayDateOnly } from '../utils/dates.js';
import { changeBookingStatus, createBookingRequest } from '../services/booking.service.js';

// Contact details are only shared once the owner has accepted: before that,
// neither side can see the other's email or phone.
const CONTACT_VISIBLE = ['accepted', 'completed'];
const PARTY_FIELDS = 'name avatarUrl city email phone';

function serialize(booking) {
  const json = booking.toJSON ? booking.toJSON() : booking;
  json.startDate = toDateOnlyString(new Date(json.startDate));
  json.endDate = toDateOnlyString(new Date(json.endDate));
  if (!CONTACT_VISIBLE.includes(json.status)) {
    for (const party of [json.renter, json.owner]) {
      if (party && typeof party === 'object') {
        delete party.email;
        delete party.phone;
      }
    }
  }
  return json;
}

const withDetails = (query) =>
  query
    .populate('item', 'title images city pricePerDay category isActive')
    .populate('renter', PARTY_FIELDS)
    .populate('owner', PARTY_FIELDS);

// POST /api/bookings  (protected)
export async function createBooking(req, res) {
  const booking = await createBookingRequest(req.body, req.user);
  const populated = await withDetails(Booking.findById(booking._id));
  res.status(201).json({ success: true, data: { booking: serialize(populated) } });
}

// GET /api/bookings?role=renter|owner&status=
export async function listBookings(req, res) {
  const { role, status } = req.validatedQuery;
  const filter = { [role]: req.user._id };
  if (status) filter.status = status;

  const bookings = await withDetails(Booking.find(filter).sort({ createdAt: -1 }));
  res.json({ success: true, data: { bookings: bookings.map(serialize) } });
}

// GET /api/bookings/:id  (renter or owner of this booking only)
export async function getBooking(req, res) {
  const booking = await withDetails(Booking.findById(req.params.id));
  const userId = String(req.user._id);
  if (!booking || (String(booking.renter._id) !== userId && String(booking.owner._id) !== userId)) {
    throw ApiError.notFound('Booking not found');
  }
  res.json({ success: true, data: { booking: serialize(booking) } });
}

// PATCH /api/bookings/:id/status  { status, note? }
export async function updateBookingStatus(req, res) {
  const { status, note } = req.body;
  await changeBookingStatus(req.params.id, req.user, status, note);
  const populated = await withDetails(Booking.findById(req.params.id));
  res.json({ success: true, data: { booking: serialize(populated) } });
}

// GET /api/items/:id/availability  (public)
// Date ranges already taken by accepted bookings, from today on. Renter
// identities are never included, only the dates.
export async function getItemAvailability(req, res) {
  const item = await Item.exists({ _id: req.params.id });
  if (!item) throw ApiError.notFound('Item not found');

  const booked = await Booking.find({
    item: req.params.id,
    status: 'accepted',
    endDate: { $gte: todayDateOnly() },
  })
    .sort({ startDate: 1 })
    .select('startDate endDate')
    .lean();

  res.json({
    success: true,
    data: {
      booked: booked.map((b) => ({ startDate: toDateOnlyString(b.startDate), endDate: toDateOnlyString(b.endDate) })),
    },
  });
}
