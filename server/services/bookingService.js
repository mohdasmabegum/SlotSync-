import Booking, { buildSlots } from '../models/Booking.js';
import Resource from '../models/Resource.js';
import { HOLD_MS, MAX_BOOKING_HOURS, SLOT_MINUTES } from '../config/constants.js';

export async function listBookings({ resourceId, date, status, tzOffset } = {}) {
  const filter = {};
  if (resourceId) filter.resourceId = resourceId;
  if (status) filter.status = status;
  if (date) {
    // tzOffset is the client's getTimezoneOffset() value.
    // getTimezoneOffset() returns minutes BEHIND UTC: UTC+1 → -60, UTC-5 → 300.
    // To convert local midnight to UTC: utc = local + offset  →  utcMs = localMidnightUTC + offsetMs
    const offsetMs = tzOffset != null ? Number(tzOffset) * 60 * 1000 : 0;
    const day = new Date(date); // parsed as UTC midnight (YYYY-MM-DD)
    if (isNaN(day)) throw Object.assign(new Error('Invalid date format'), { status: 400 });
    // local midnight in UTC = UTC midnight + offset
    const localMidnightUTC = new Date(day.getTime() + offsetMs);
    filter.start = { $gte: localMidnightUTC, $lt: new Date(localMidnightUTC.getTime() + 86400000) };
  }
  return Booking.find(filter).populate('resourceId', 'name type capacity').sort({ start: 1 });
}

export async function getBookingById(id) {
  const booking = await Booking.findById(id).populate('resourceId', 'name type capacity');
  if (!booking) throw Object.assign(new Error('Booking not found'), { status: 404 });
  return booking;
}

export async function createBooking({ resourceId, userName, start, end }) {
  if (!resourceId || !userName || !start || !end) {
    throw Object.assign(
      new Error('Missing required fields: resourceId, userName, start, end'),
      { status: 400 }
    );
  }

  const resource = await Resource.findById(resourceId);
  if (!resource || !resource.is_active) {
    throw Object.assign(new Error('Resource not found or inactive'), { status: 404 });
  }

  const startDate = new Date(start);
  const endDate = new Date(end);

  if (isNaN(startDate) || isNaN(endDate)) {
    throw Object.assign(new Error('Invalid start or end date'), { status: 400 });
  }
  if (endDate <= startDate) {
    throw Object.assign(new Error('End time must be after start time'), { status: 400 });
  }

  const durationMinutes = (endDate - startDate) / 60000;
  if (durationMinutes < 15) {
    throw Object.assign(new Error('Minimum booking duration is 15 minutes'), { status: 400 });
  }
  if (durationMinutes > MAX_BOOKING_HOURS * 60) {
    throw Object.assign(new Error(`Maximum booking duration is ${MAX_BOOKING_HOURS} hours`), { status: 400 });
  }

  if (startDate.getUTCMinutes() % 15 !== 0 || startDate.getUTCSeconds() !== 0) {
    throw Object.assign(new Error('Start time must be on a 15-minute boundary (e.g. 09:00, 09:15, 09:30, 09:45)'), { status: 400 });
  }
  if (endDate.getUTCMinutes() % 15 !== 0 || endDate.getUTCSeconds() !== 0) {
    throw Object.assign(new Error('End time must be on a 15-minute boundary'), { status: 400 });
  }

  const slots = buildSlots(startDate, endDate);
  const expiresAt = new Date(Date.now() + HOLD_MS);

  const booking = new Booking({ resourceId, userName, start: startDate, end: endDate, status: 'pending', slots, expiresAt });
  await booking.save();
  return booking;
}

export async function confirmBooking(id) {
  const booking = await Booking.findById(id);
  if (!booking) throw Object.assign(new Error('Booking not found'), { status: 404 });
  if (booking.status === 'cancelled') {
    throw Object.assign(new Error('Cannot confirm a cancelled booking'), { status: 400 });
  }
  if (booking.status === 'confirmed') {
    throw Object.assign(new Error('Booking is already confirmed'), { status: 400 });
  }
  if (new Date() > booking.expiresAt) {
    throw Object.assign(new Error('Hold has expired — please create a new booking'), { status: 410 });
  }
  booking.status = 'confirmed';
  await booking.save();
  return booking;
}

export async function cancelBooking(id) {
  const booking = await Booking.findById(id);
  if (!booking) throw Object.assign(new Error('Booking not found'), { status: 404 });
  if (booking.status === 'cancelled') {
    throw Object.assign(new Error('Booking is already cancelled'), { status: 400 });
  }
  booking.status = 'cancelled';
  booking.slots = [];
  await booking.save();
  return booking;
}

/**
 * Returns availability for a resource on a given local date.
 * tzOffset is the client's getTimezoneOffset() value (e.g. -60 for UTC+1).
 * Slots are generated for the local day (local midnight to local midnight),
 * stored as UTC ISO strings in startUTC/endUTC.
 */
export async function getAvailability(resourceId, date, tzOffset = 0) {
  const resource = await Resource.findById(resourceId);
  if (!resource || !resource.is_active) {
    throw Object.assign(new Error('Resource not found or inactive'), { status: 404 });
  }

  const day = new Date(date); // parsed as UTC midnight (YYYY-MM-DD)
  if (isNaN(day)) throw Object.assign(new Error('Invalid date'), { status: 400 });

  // Convert local midnight to UTC: local midnight UTC = UTC midnight + offsetMs
  const offsetMs = Number(tzOffset) * 60 * 1000;
  const localMidnightUTC = new Date(day.getTime() + offsetMs);
  const localNextDayUTC  = new Date(localMidnightUTC.getTime() + 86400000);

  // Release expired pending holds before computing availability
  await releaseExpiredHolds();

  const bookings = await Booking.find({
    resourceId,
    status: { $in: ['pending', 'confirmed'] },
    start: { $lt: localNextDayUTC },
    end:   { $gt: localMidnightUTC }
  }).sort({ start: 1 });

  // Build slot map keyed by startUTC ISO string for reliable lookup
  const bookedSlotMap = {};
  for (const b of bookings) {
    // Re-derive slot start times from booking start/end
    let cursor = new Date(b.start);
    while (cursor < b.end) {
      bookedSlotMap[cursor.toISOString()] = { bookingId: b._id, userName: b.userName, status: b.status };
      cursor = new Date(cursor.getTime() + SLOT_MINUTES * 60 * 1000);
    }
  }

  // Generate all 15-min slots for the local day
  const allSlots = [];
  let cursor = new Date(localMidnightUTC);
  while (cursor < localNextDayUTC) {
    const next = new Date(cursor.getTime() + SLOT_MINUTES * 60 * 1000);
    const booked = bookedSlotMap[cursor.toISOString()];
    // slot key uses UTC HH:MM for DB compatibility
    const h1 = String(cursor.getUTCHours()).padStart(2, '0');
    const m1 = String(cursor.getUTCMinutes()).padStart(2, '0');
    const h2 = String(next.getUTCHours()).padStart(2, '0');
    const m2 = String(next.getUTCMinutes()).padStart(2, '0');
    const key = `${h1}:${m1}-${h2}:${m2}`;
    allSlots.push({
      slot: key,
      startUTC: cursor.toISOString(),
      endUTC: next.toISOString(),
      available: !booked,
      ...(booked || {})
    });
    cursor = next;
  }

  return {
    resource: { _id: resource._id, name: resource.name, type: resource.type, capacity: resource.capacity },
    date,
    slots: allSlots
  };
}

/**
 * Returns availability for a resource for 7 days starting from startDate.
 */
export async function getWeekAvailability(resourceId, startDate, tzOffset = 0) {
  const start = new Date(startDate);
  if (isNaN(start)) throw Object.assign(new Error('Invalid startDate'), { status: 400 });
  const dates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    return d.toISOString().split('T')[0];
  });
  return Promise.all(dates.map(date => getAvailability(resourceId, date, tzOffset)));
}

/**
 * Releases expired pending holds by cancelling them and freeing their slots.
 * Called automatically before availability queries.
 */
export async function releaseExpiredHolds() {
  const expired = await Booking.find({
    status: 'pending',
    expiresAt: { $lt: new Date() }
  });
  for (const b of expired) {
    b.status = 'cancelled';
    b.slots = [];
    await b.save();
  }
  return expired.length;
}
