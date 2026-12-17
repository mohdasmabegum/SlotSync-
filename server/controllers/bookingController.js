import * as bookingService from '../services/bookingService.js';

export async function getBookings(req, res, next) {
  try {
    const bookings = await bookingService.listBookings(req.query);
    res.json(bookings);
  } catch (err) { next(err); }
}

export async function getBooking(req, res, next) {
  try {
    const booking = await bookingService.getBookingById(req.params.id);
    res.json(booking);
  } catch (err) { next(err); }
}

export async function createBooking(req, res, next) {
  try {
    const booking = await bookingService.createBooking(req.body);
    res.status(201).json({
      booking,
      hold_expires_at: booking.expiresAt,
      message: 'Booking created with 5-minute temporary hold'
    });
  } catch (err) { next(err); }
}

export async function confirmBooking(req, res, next) {
  try {
    const booking = await bookingService.confirmBooking(req.params.id);
    res.json(booking);
  } catch (err) { next(err); }
}

export async function cancelBooking(req, res, next) {
  try {
    const booking = await bookingService.cancelBooking(req.params.id);
    res.json({ success: true, booking });
  } catch (err) { next(err); }
}

export async function getAvailability(req, res, next) {
  try {
    const { resourceId, date, tzOffset } = req.query;
    if (!resourceId || !date) {
      return res.status(400).json({ error: 'resourceId and date query params are required' });
    }
    const availability = await bookingService.getAvailability(resourceId, date, Number(tzOffset) || 0);
    res.json(availability);
  } catch (err) { next(err); }
}

export async function getWeekAvailability(req, res, next) {
  try {
    const { resourceId, startDate, tzOffset } = req.query;
    if (!resourceId || !startDate) {
      return res.status(400).json({ error: 'resourceId and startDate query params are required' });
    }
    const results = await bookingService.getWeekAvailability(resourceId, startDate, Number(tzOffset) || 0);
    res.json(results);
  } catch (err) { next(err); }
}

export async function releaseExpiredHolds(req, res, next) {
  try {
    const count = await bookingService.releaseExpiredHolds();
    res.json({ released: count });
  } catch (err) { next(err); }
}
