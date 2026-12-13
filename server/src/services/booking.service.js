import mongoose from 'mongoose';
import { Booking } from '../models/Booking.js';
import { Item } from '../models/Item.js';
import { ApiError } from '../utils/ApiError.js';
import { daysInclusive, todayDateOnly } from '../utils/dates.js';

// Two date ranges (inclusive) overlap when each starts on/before the other ends.
// 14-16 Dec and 16-18 Dec overlap (both want the 16th).
export function overlapFilter(startDate, endDate) {
  return { startDate: { $lte: endDate }, endDate: { $gte: startDate } };
}

// The server always computes the price. The client shows the same maths as a
// preview, but a request can never set its own total.
export function calculatePrice(pricePerDay, startDate, endDate) {
  const days = daysInclusive(startDate, endDate);
  return { days, pricePerDay, totalPrice: days * pricePerDay };
}

export async function createBookingRequest({ itemId, startDate, endDate, message }, renter) {
  const item = await Item.findById(itemId);
  if (!item || !item.isActive) throw ApiError.notFound('This item is not available for booking');
  if (item.owner.equals(renter._id)) throw ApiError.badRequest("You can't book your own item");

  const clash = await Booking.exists({ item: item._id, status: 'accepted', ...overlapFilter(startDate, endDate) });
  if (clash) throw ApiError.conflict('Those dates are already booked. Please choose different dates.');

  const duplicate = await Booking.exists({
    item: item._id,
    renter: renter._id,
    status: 'pending',
    ...overlapFilter(startDate, endDate),
  });
  if (duplicate) throw ApiError.conflict('You already have a pending request for these dates');

  return Booking.create({
    item: item._id,
    renter: renter._id,
    owner: item.owner,
    startDate,
    endDate,
    ...calculatePrice(item.pricePerDay, startDate, endDate),
    itemTitle: item.title,
    message,
    statusHistory: [{ status: 'pending', by: renter._id }],
  });
}

// Who may move a booking from one status to another, plus any extra rule.
// Anything not listed here is an invalid transition.
const TRANSITIONS = {
  pending: {
    accepted: { by: 'owner' },
    rejected: { by: 'owner' },
    cancelled: { by: 'renter' },
  },
  accepted: {
    cancelled: {
      by: 'either',
      check: (booking, today) =>
        booking.startDate > today ? null : 'A rental that has already started cannot be cancelled',
    },
    completed: {
      by: 'owner',
      check: (booking, today) =>
        booking.startDate <= today ? null : "You can't mark an item returned before the rental starts",
    },
  },
};

// Applies a status change. Runs in a transaction so that accepting a booking,
// checking for clashes and auto-rejecting overlapping requests happen together.
export async function changeBookingStatus(bookingId, user, nextStatus, note) {
  return mongoose.connection.transaction(async (session) => {
    const booking = await Booking.findById(bookingId).session(session);
    const isOwner = booking?.owner.equals(user._id);
    const isRenter = booking?.renter.equals(user._id);
    // Same 404 for "doesn't exist" and "not yours": don't reveal other people's bookings.
    if (!booking || (!isOwner && !isRenter)) throw ApiError.notFound('Booking not found');

    const rule = TRANSITIONS[booking.status]?.[nextStatus];
    if (!rule) throw ApiError.conflict(`A ${booking.status} booking can't be changed to ${nextStatus}`);

    const allowed = rule.by === 'either' || (rule.by === 'owner' ? isOwner : isRenter);
    if (!allowed) throw ApiError.forbidden(`Only the ${rule.by} can mark this booking ${nextStatus}`);

    const problem = rule.check?.(booking, todayDateOnly());
    if (problem) throw ApiError.badRequest(problem);

    if (nextStatus === 'accepted') {
      // Writing to the item makes concurrent acceptances for the same item
      // conflict; MongoDB aborts one, mongoose retries it, and the retry then
      // sees the booking the other one accepted.
      await Item.updateOne({ _id: booking.item }, { $inc: { bookingVersion: 1 } }, { session });

      const clash = await Booking.exists({
        _id: { $ne: booking._id },
        item: booking.item,
        status: 'accepted',
        ...overlapFilter(booking.startDate, booking.endDate),
      }).session(session);
      if (clash) throw ApiError.conflict('These dates overlap a booking you already accepted');

      // Other renters' requests for the same dates can no longer be honoured.
      await Booking.updateMany(
        {
          _id: { $ne: booking._id },
          item: booking.item,
          status: 'pending',
          ...overlapFilter(booking.startDate, booking.endDate),
        },
        {
          $set: { status: 'rejected' },
          $push: { statusHistory: { status: 'rejected', note: 'These dates were booked by another renter', at: new Date() } },
        },
        { session }
      );
    }

    booking.status = nextStatus;
    booking.statusHistory.push({ status: nextStatus, by: user._id, note });
    await booking.save({ session });
    return booking;
  });
}
