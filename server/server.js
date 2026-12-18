import dotenv from 'dotenv';
dotenv.config();

import connectDB from './config/mongoose.js';
import app from './app.js';
import Booking from './models/Booking.js';
import { releaseExpiredHolds } from './services/bookingService.js';
import { HOLD_MS } from './config/constants.js';

const startServer = async () => {
  await connectDB();
  await Booking.syncIndexes();

  // Release any holds that expired while server was down
  const released = await releaseExpiredHolds();
  if (released > 0) console.log(`🔓 Released ${released} expired hold(s) on startup`);

  // Periodic cleanup every HOLD_MS (5 minutes)
  setInterval(async () => {
    const count = await releaseExpiredHolds();
    if (count > 0) console.log(`🔓 Released ${count} expired hold(s)`);
  }, HOLD_MS);

  const port = process.env.PORT || 5000;
  app.listen(port, () => {
    console.log(`🚀 Server running on port ${port}`);
  });
};

startServer();
