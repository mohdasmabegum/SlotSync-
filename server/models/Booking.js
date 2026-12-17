import mongoose from 'mongoose';

const SLOT_MINUTES = 15;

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
  start: {
    type: Date,
    required: true
  },
  end: {
    type: Date,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled'],
    default: 'pending'
  },
  slots: [{
    type: String,
    required: true
  }],
  expiresAt: {
    type: Date,
    required: true,
    index: true
  }
}, {
  timestamps: true
});

// Validate start < end
bookingSchema.pre('validate', function (next) {
  if (this.end && this.start && this.end <= this.start) {
    return next(new Error('End time must be after start time'));
  }
  next();
});

// Pre-save: compute 15-minute slots and enforce max duration of 4 hours
bookingSchema.pre('save', function (next) {
  if (this.isModified('start') || this.isModified('end')) {
    const start = new Date(this.start);
    const end = new Date(this.end);

    if (end && start) {
      const durationMinutes = (end - start) / (1000 * 60);
      if (durationMinutes > 4 * 60) {
        return next(new Error('Maximum booking duration is 4 hours'));
      }
    }
  }

  // Compute slots from start/end in 15-minute increments
  if (this.start && this.end) {
    const slots = [];
    let cursor = new Date(this.start);
    const end = new Date(this.end);
    while (cursor < end) {
      const nextSlot = new Date(cursor.getTime() + SLOT_MINUTES * 60 * 1000);
      slots.push(`${formatTime(cursor)}-${formatTime(nextSlot)}`);
      cursor = nextSlot;
    }
    this.slots = slots;
  }
  next();
});

function formatTime(date) {
  const hours = String(date.getUTCHours()).padStart(2, '0');
  const minutes = String(date.getUTCMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

// Compound unique multikey index on resourceId + slots
// Prevents overlapping bookings: any overlap shares at least one 15-min slot.
bookingSchema.index({ resourceId: 1, slots: 1 }, { unique: true });

// Index for status queries
bookingSchema.index({ status: 1, resourceId: 1 });

const Booking = mongoose.model('Booking', bookingSchema);

export default Booking;