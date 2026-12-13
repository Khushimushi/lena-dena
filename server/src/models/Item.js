import mongoose from 'mongoose';
import { CATEGORY_VALUES, CONDITIONS } from '../constants/categories.js';

export const MAX_IMAGES = 5;

// A thing an owner lends out for a daily price.
const itemSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: 3,
      maxlength: 100,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },
    category: { type: String, required: true, enum: CATEGORY_VALUES },
    condition: { type: String, enum: CONDITIONS, default: 'good' },
    pricePerDay: {
      type: Number,
      required: [true, 'Daily price is required'],
      min: [1, 'Price must be at least 1'],
      max: [100000, 'Price is too high'],
    },
    city: { type: String, required: [true, 'City is required'], trim: true, maxlength: 60 },
    // References into the images collection; the first one is the cover photo.
    images: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Image' }],
      validate: [(arr) => arr.length <= MAX_IMAGES, `At most ${MAX_IMAGES} images`],
    },
    // Owners can pause a listing without deleting it; paused items are hidden from browse.
    isActive: { type: Boolean, default: true },
    // Kept up to date by services/review.service.js; stored here so browse can sort by rating cheaply.
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0 },
    // Incremented whenever a booking for this item is requested or accepted.
    // Both happen in a transaction that writes this field first, so two
    // simultaneous ones collide (write conflict) and MongoDB retries one: they
    // can't both pass the overlap/duplicate check. See services/booking.service.js.
    bookingVersion: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Indexes matching the browse page's filters and sort orders.
itemSchema.index({ isActive: 1, category: 1, createdAt: -1 });
itemSchema.index({ isActive: 1, pricePerDay: 1 });

itemSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.__v;
    delete ret.bookingVersion;
    return ret;
  },
});

export const Item = mongoose.model('Item', itemSchema);
