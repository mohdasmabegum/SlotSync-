import express from 'express';
import { validateBooking } from '../middleware/validate.js';
import {
  getBookings,
  getBooking,
  createBooking,
  confirmBooking,
  cancelBooking,
  getAvailability,
  getWeekAvailability,
  releaseExpiredHolds
} from '../controllers/bookingController.js';

const router = express.Router();

router.get('/availability',       getAvailability);
router.get('/availability/week',  getWeekAvailability);
router.post('/release-expired',   releaseExpiredHolds);
router.get('/',                   getBookings);
router.get('/:id',                getBooking);
router.post('/',                  validateBooking, createBooking);
router.put('/:id/confirm',        confirmBooking);
router.put('/:id/cancel',         cancelBooking);

export default router;
