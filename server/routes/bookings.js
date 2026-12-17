import express from 'express';
import Booking from '../models/Booking';

const router = express.Router();

// POST /api/bookings - Create a new booking with 5-min hold
router.post('/', async (req, res) => {
  try {
    const { resourceId, userName, start, end } = req.body;

    if (!resourceId || !userName || !start || !end) {
      return res.status(400).json({ error: 'Missing required fields: resourceId, userName, start, end' });
    }

    // Validate start < end
    const startDate = new Date(start);
    const endDate = new Date(end);

    if (endDate <= startDate) {
      return res.status(400).json({ error: 'End time must be after start time' });
    }

    // Duration validation
    const durationMinutes = (endDate - startDate) / (1000 * 60);
    if (durationMinutes > 4 * 60) {
      return res.status(400).json({ error: 'Maximum booking duration is 4 hours' });
    }

    // Check for slot conflicts using the compound unique index
    // Convert start/end to 15-min slots
    const slots = [];
    let cursor = new Date(startDate);
    while (cursor < endDate) {
      const nextSlot = new Date(cursor.getTime() + 15 * 60 * 1000);
      slots.push(`${formatTime(cursor)}-${formatTime(nextSlot)}`);
      cursor = nextSlot;
    }

    // Try to create booking - will fail with 409 if slots overlap existing booking
    const booking = new Booking({
      resourceId,
      userName,
      start: startDate,
      end: endDate,
      status: 'pending',
      slots,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000), // 5-minute hold
    });

    await booking.save();

    res.status(201).json({
      booking,
      hold_expires_at: new Date(Date.now() + 5 * 60 * 1000),
      message: 'Booking created with 5-minute temporary hold'
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: 'Booking conflict detected - this slot is already booked' });
    }
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/bookings/:id/confirm - Confirm booking before hold expires
router.put('/:id/confirm', async (req, res) => {
  try {
    const booking = await Booking.findByIdAndUpdate(
      req.params.id,
      { status: 'confirmed' },
      { new: true }
    );

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    res.json(booking);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/bookings/:id/cancel - Cancel booking
router.delete('/:id', async (req, res) => {
  try {
    const booking = await Booking.findByIdAndDelete(req.params.id);

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/bookings - List all bookings
router.get('/', async (_req, res) => {
  try {
    const bookings = await Booking.find()
      .populate('resourceId', 'name type')
      .sort({ start: 1 });
    res.json(bookings);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;

function formatTime(date) {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}