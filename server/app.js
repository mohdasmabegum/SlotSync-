import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import resourceRoutes from './routes/resources.js';
import bookingRoutes from './routes/bookings.js';

const app = express();

// Security headers
app.use(helmet());

// Enable CORS
app.use(cors());

// Parse JSON bodies
app.use(express.json());

// Health check
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

// API routes
app.use('/api/resources', resourceRoutes);
app.use('/api/bookings', bookingRoutes);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Centralized error handler
app.use((err, _req, res, _next) => {
  console.error('❌ Error:', err.message);

  if (err.code === 11000) {
    return res.status(409).json({
      error: 'Booking conflict detected',
      details: 'This slot is already booked for the requested resource.'
    });
  }

  res.status(err.status || 500).json({
    error: err.message || 'Internal server error'
  });
});

export default app;