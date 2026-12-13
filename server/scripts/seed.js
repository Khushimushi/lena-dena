// Fills the database with demo users and listings.
//   npm run seed --prefix server
// Safe to re-run: it only replaces data belonging to the demo accounts below.
import { env } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Item } from '../src/models/Item.js';
import { Booking } from '../src/models/Booking.js';
import { deleteImages } from '../src/services/image.service.js';

if (env.nodeEnv === 'production' && !process.argv.includes('--force')) {
  console.error('Refusing to seed a production database. Pass --force if you really mean it.');
  process.exit(1);
}

const DEMO_PASSWORD = 'demo12345';

const owners = [
  { name: 'Priya Sharma', email: 'priya@example.com', city: 'Pune', bio: 'Weekend photographer and trekker.' },
  { name: 'Arjun Mehta', email: 'arjun@example.com', city: 'Mumbai', bio: 'DIY enthusiast with a garage full of tools.' },
  { name: 'Demo Renter', email: 'demo@example.com', city: 'Pune', bio: 'Rents gear for trips.' },
];

// [ownerIndex, item]
const items = [
  [0, { title: 'Canon EOS 200D DSLR with 18-55mm lens', category: 'cameras', condition: 'like-new', pricePerDay: 650, city: 'Pune',
    description: 'Lightweight DSLR, perfect for travel. Includes kit lens, 2 batteries, charger, 64 GB card and a shoulder bag.' }],
  [0, { title: 'GoPro Hero 11 action camera', category: 'cameras', condition: 'good', pricePerDay: 500, city: 'Pune',
    description: 'Waterproof to 10 m. Comes with chest mount, helmet mount, selfie stick and 3 batteries.' }],
  [0, { title: '4-person dome tent (Quechua)', category: 'outdoor', condition: 'good', pricePerDay: 300, city: 'Pune',
    description: 'Easy 10-minute setup, rainfly included. Used on a dozen Sahyadri treks, no tears.' }],
  [0, { title: 'Trekking backpack 60L with rain cover', category: 'outdoor', condition: 'like-new', pricePerDay: 150, city: 'Pune',
    description: 'Adjustable torso length, hip belt pockets, hydration sleeve. Ideal for 3-5 day treks.' }],
  [0, { title: 'Yamaha acoustic guitar F310', category: 'music', condition: 'good', pricePerDay: 200, city: 'Pune',
    description: 'Great beginner guitar, freshly restrung. Soft case and capo included.' }],
  [1, { title: 'Bosch cordless drill + bit set', category: 'tools', condition: 'good', pricePerDay: 180, city: 'Mumbai',
    description: '18V drill/driver with two batteries and a 30-piece bit set. Wall plugs available on request.' }],
  [1, { title: 'Pressure washer (Karcher K2)', category: 'tools', condition: 'good', pricePerDay: 400, city: 'Mumbai',
    description: 'Cleans cars, bikes, balconies. 110 bar. Hose and spray gun included.' }],
  [1, { title: 'PlayStation 5 with two controllers', category: 'electronics', condition: 'like-new', pricePerDay: 700, city: 'Mumbai',
    description: 'Disc edition with FIFA and Spider-Man 2. HDMI cable and charging dock included.' }],
  [1, { title: 'Party speaker JBL PartyBox 110', category: 'party', condition: 'good', pricePerDay: 900, city: 'Mumbai',
    description: '160W with light show and mic input. Battery lasts about 12 hours.' }],
  [1, { title: 'Hero Sprint 21-speed mountain bike', category: 'vehicles', condition: 'fair', pricePerDay: 250, city: 'Mumbai',
    description: 'Front suspension, disc brakes. Helmet and lock included. Some cosmetic scratches.' }],
  [1, { title: 'Badminton set with net and 4 rackets', category: 'sports', condition: 'good', pricePerDay: 120, city: 'Mumbai',
    description: 'Yonex rackets, portable net with stand, a tube of shuttles.' }],
  [0, { title: 'Projector 1080p with 100-inch screen', category: 'electronics', condition: 'good', pricePerDay: 800, city: 'Pune',
    description: 'Movie nights or presentations. HDMI, USB and a foldable tripod screen.' }],
];

async function upsertOwner({ email, ...profile }) {
  let user = await User.findOne({ email });
  if (!user) user = new User({ email, password: DEMO_PASSWORD });
  Object.assign(user, profile);
  await user.save();
  return user;
}

async function main() {
  await connectDB(env.mongoUri);

  const users = [];
  for (const owner of owners) users.push(await upsertOwner(owner));
  const ownerIds = users.map((u) => u._id);

  // Remove only the demo accounts' previous listings (and their photos).
  const oldItems = await Item.find({ owner: { $in: ownerIds } }).select('images');
  await deleteImages(oldItems.flatMap((i) => i.images));
  await Item.deleteMany({ owner: { $in: ownerIds } });
  // ...and any bookings the demo accounts made or received, so none point at deleted items.
  await Booking.deleteMany({ $or: [{ owner: { $in: ownerIds } }, { renter: { $in: ownerIds } }] });

  // Spread createdAt over the past few weeks so "Newest" sorting looks natural.
  const now = Date.now();
  const docs = items.map(([ownerIndex, item], i) => ({
    ...item,
    owner: users[ownerIndex]._id,
    createdAt: new Date(now - i * 2 * 24 * 60 * 60 * 1000),
  }));
  await Item.insertMany(docs);

  console.log(`Seeded ${users.length} users and ${docs.length} items.`);
  console.log(`Log in as any of: ${owners.map((o) => o.email).join(', ')} (password: ${DEMO_PASSWORD})`);
  await disconnectDB();
}

main().catch(async (err) => {
  console.error(err);
  await disconnectDB();
  process.exit(1);
});
