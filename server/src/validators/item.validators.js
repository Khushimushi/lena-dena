import { z } from 'zod';
import { CATEGORY_VALUES, CONDITIONS } from '../constants/categories.js';
import { MAX_IMAGES } from '../models/Item.js';
import { objectId, optionalQuery } from './common.validators.js';

const conditionSchema = z.enum(CONDITIONS, 'Choose a valid condition');

const imagesSchema = z
  .array(objectId)
  .max(MAX_IMAGES, `At most ${MAX_IMAGES} images`)
  .refine((ids) => new Set(ids).size === ids.length, 'Duplicate images');

const itemFields = {
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(100),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(2000),
  category: z.enum(CATEGORY_VALUES, 'Choose a valid category'),
  condition: conditionSchema.default('good'),
  pricePerDay: z.coerce
    .number('Price must be a number')
    .int('Price must be a whole number')
    .min(1, 'Price must be at least 1')
    .max(100000, 'Price is too high'),
  city: z.string().trim().min(2, 'City is required').max(60),
  images: imagesSchema.default([]),
};

export const createItemSchema = z.object(itemFields);

// Every field optional on update, plus the pause/unpause switch.
// .partial() would keep the defaults above, which would silently reset
// condition/images on every PATCH, so rebuild without them.
export const updateItemSchema = z
  .object({
    ...itemFields,
    condition: conditionSchema,
    images: imagesSchema,
    isActive: z.boolean(),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Nothing to update');

export const SORT_OPTIONS = {
  newest: { createdAt: -1 },
  price_asc: { pricePerDay: 1, createdAt: -1 },
  price_desc: { pricePerDay: -1, createdAt: -1 },
  rating: { ratingAverage: -1, ratingCount: -1, createdAt: -1 },
};

export const listItemsQuerySchema = z
  .object({
    q: optionalQuery(z.string().trim().max(100)),
    category: optionalQuery(z.enum(CATEGORY_VALUES, 'Unknown category')),
    city: optionalQuery(z.string().trim().max(60)),
    minPrice: optionalQuery(z.coerce.number().min(0)),
    maxPrice: optionalQuery(z.coerce.number().min(0)),
    sort: optionalQuery(z.enum(Object.keys(SORT_OPTIONS))).default('newest'),
    page: optionalQuery(z.coerce.number().int().min(1)).default(1),
    limit: optionalQuery(z.coerce.number().int().min(1).max(50)).default(12),
  })
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    message: 'Minimum price cannot be more than maximum price',
    path: ['minPrice'],
  });
