import mongoose from 'mongoose';
import { SLOT_MINUTES, MAX_BOOKING_HOURS } from '../config/constants.js';

function formatTime(date) {
  const h = String(date.getUTCHours()).padStart(2, '0');
  const m = String(date.getUTCMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function buildSlots(start, end) {
  const slots = [];
  let cursor = new Date(start);
  while (cursor < end) {
    const next = new Date(cursor.getTime() + SLOT_MINUTES * 60 * 1000);
    slots.push(`${formatTime(cursor)}-${formatTime(next)}`);
    cursor = next;
  }
  return slots;
}

const bookingSchema = new mongoose.Schema({
  resourceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Resource',
    required: true,
    index: true
  },
  userName: {
    type: String,
    required: true,
    trim: true
  },
  start: { type: Date, required: true },
  end:   { type: Date, required: true },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled'],
    default: 'pending'
  },
  slots: [{ type: String }],
  expiresAt: { type: Date, required: true, index: true }
}, { timestamps: true });

// Validate start < end
bookingSchema.pre('validate', function (next) {
  if (this.start && this.end && this.end <= this.start) {
    return next(new Error('End time must be after start time'));
  }
  next();
});

// Pre-save: only recompute slots when start or end changes (not on status/cancel updates)
bookingSchema.pre('save', function (next) {
  const startOrEndChanged = this.isModified('start') || this.isModified('end');

  if (startOrEndChanged) {
    const start = new Date(this.start);
    const end = new Date(this.end);
    const durationMinutes = (end - start) / (1000 * 60);

    if (durationMinutes > MAX_BOOKING_HOURS * 60) {
      return next(new Error(`Maximum booking duration is ${MAX_BOOKING_HOURS} hours`));
    }

    // Only set slots if status is not cancelled (cancelled bookings have empty slots)
    if (this.status !== 'cancelled') {
      this.slots = buildSlots(start, end);
    }
  }

  next();
});

// Compound unique multikey index — prevents overlapping active bookings
bookingSchema.index(
  { resourceId: 1, slots: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['pending', 'confirmed'] } }
  }
);
bookingSchema.index({ status: 1, resourceId: 1 });

export { buildSlots, formatTime };
const Booking = mongoose.model('Booking', bookingSchema);
export default Booking;
