import { Router } from 'express';
import healthRoutes from './health.routes.js';

// One place that mounts every feature's router under /api.
// Each milestone adds a line here (auth, items, bookings, ...).
const router = Router();

router.use('/health', healthRoutes);

export default router;
