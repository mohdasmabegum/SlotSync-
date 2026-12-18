import request from 'supertest';
import mongoose from 'mongoose';
import app from '../app.js';
import { startTestDB, stopTestDB, clearTestDB } from './testSetup.js';

// Helper: ISO string for a UTC time today
function utcTime(h, m) {
  const d = new Date();
  d.setUTCHours(h, m, 0, 0);
  return d.toISOString();
}

let resourceId;

beforeAll(async () => { await startTestDB(); });
afterAll(async () => { await stopTestDB(); });
beforeEach(async () => { await clearTestDB(); });

// ─── Resources ────────────────────────────────────────────────────────────────

describe('Resources API', () => {
  test('POST /api/resources — creates a resource', async () => {
    const res = await request(app).post('/api/resources').send({
      name: 'Room A', type: 'meeting_room', capacity: 10
    });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Room A');
    resourceId = res.body._id;
  });

  test('GET /api/resources — lists active resources', async () => {
    await request(app).post('/api/resources').send({ name: 'Lab 1', type: 'lab', capacity: 5 });
    const res = await request(app).get('/api/resources');
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(1);
  });

  test('POST /api/resources — rejects invalid type', async () => {
    const res = await request(app).post('/api/resources').send({
      name: 'Bad Room', type: 'invalid_type', capacity: 5
    });
    expect(res.status).toBe(400);
  });

  test('POST /api/resources — rejects missing name', async () => {
    const res = await request(app).post('/api/resources').send({ type: 'lab', capacity: 5 });
    expect(res.status).toBe(400);
  });

  test('GET /api/resources/:id — returns single resource', async () => {
    const created = await request(app).post('/api/resources').send({
      name: 'Room B', type: 'workspace', capacity: 4
    });
    const res = await request(app).get(`/api/resources/${created.body._id}`);
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Room B');
  });

  test('GET /api/resources/:id — 404 for unknown id', async () => {
    const fakeId = new mongoose.Types.ObjectId();
    const res = await request(app).get(`/api/resources/${fakeId}`);
    expect(res.status).toBe(404);
  });
});

// ─── Bookings ─────────────────────────────────────────────────────────────────

describe('Bookings API', () => {
  let rid; // resource id for booking tests

  beforeEach(async () => {
    const r = await request(app).post('/api/resources').send({
      name: 'Test Room', type: 'meeting_room', capacity: 8
    });
    rid = r.body._id;
  });

  test('POST /api/bookings — creates a booking (pending hold)', async () => {
    const res = await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Alice',
      start: utcTime(9, 0), end: utcTime(10, 0)
    });
    expect(res.status).toBe(201);
    expect(res.body.booking.status).toBe('pending');
    expect(res.body.hold_expires_at).toBeDefined();
    expect(res.body.booking.slots.length).toBe(4); // 4 × 15-min slots
  });

  test('POST /api/bookings — prevents exact duplicate booking', async () => {
    await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Alice',
      start: utcTime(9, 0), end: utcTime(10, 0)
    });
    const res = await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Bob',
      start: utcTime(9, 0), end: utcTime(10, 0)
    });
    expect(res.status).toBe(409);
  });

  test('POST /api/bookings — prevents partial overlap (start inside existing)', async () => {
    await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Alice',
      start: utcTime(9, 0), end: utcTime(10, 0)
    });
    const res = await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Bob',
      start: utcTime(9, 30), end: utcTime(10, 30)
    });
    expect(res.status).toBe(409);
  });

  test('POST /api/bookings — prevents partial overlap (end inside existing)', async () => {
    await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Alice',
      start: utcTime(9, 0), end: utcTime(10, 0)
    });
    const res = await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Bob',
      start: utcTime(8, 30), end: utcTime(9, 30)
    });
    expect(res.status).toBe(409);
  });

  test('POST /api/bookings — prevents complete overlap (superset)', async () => {
    await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Alice',
      start: utcTime(9, 0), end: utcTime(10, 0)
    });
    const res = await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Bob',
      start: utcTime(8, 0), end: utcTime(11, 0)
    });
    expect(res.status).toBe(409);
  });

  test('POST /api/bookings — allows back-to-back bookings', async () => {
    await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Alice',
      start: utcTime(9, 0), end: utcTime(10, 0)
    });
    const res = await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Bob',
      start: utcTime(10, 0), end: utcTime(11, 0)
    });
    expect(res.status).toBe(201);
  });

  test('POST /api/bookings — allows same time on different resources', async () => {
    const r2 = await request(app).post('/api/resources').send({
      name: 'Room 2', type: 'lab', capacity: 4
    });
    await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Alice',
      start: utcTime(9, 0), end: utcTime(10, 0)
    });
    const res = await request(app).post('/api/bookings').send({
      resourceId: r2.body._id, userName: 'Bob',
      start: utcTime(9, 0), end: utcTime(10, 0)
    });
    expect(res.status).toBe(201);
  });

  test('POST /api/bookings — enforces 15-minute slot alignment', async () => {
    const res = await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Alice',
      start: utcTime(9, 7), end: utcTime(10, 7)
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/15-minute/);
  });

  test('POST /api/bookings — enforces max 4-hour duration', async () => {
    const res = await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Alice',
      start: utcTime(8, 0), end: utcTime(13, 0)
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/4 hours/);
  });

  test('POST /api/bookings — rejects end before start', async () => {
    const res = await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Alice',
      start: utcTime(10, 0), end: utcTime(9, 0)
    });
    expect(res.status).toBe(400);
  });

  test('PUT /api/bookings/:id/confirm — confirms a pending booking', async () => {
    const created = await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Alice',
      start: utcTime(9, 0), end: utcTime(10, 0)
    });
    const id = created.body.booking._id;
    const res = await request(app).put(`/api/bookings/${id}/confirm`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('confirmed');
  });

  test('PUT /api/bookings/:id/cancel — cancels a booking and frees slots', async () => {
    const created = await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Alice',
      start: utcTime(9, 0), end: utcTime(10, 0)
    });
    const id = created.body.booking._id;
    const cancelRes = await request(app).put(`/api/bookings/${id}/cancel`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('cancelled');

    // Rebook the same slot after cancel
    const rebookRes = await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Bob',
      start: utcTime(9, 0), end: utcTime(10, 0)
    });
    expect(rebookRes.status).toBe(201);
  });

  test('PUT /api/bookings/:id/cancel — cannot cancel twice', async () => {
    const created = await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Alice',
      start: utcTime(9, 0), end: utcTime(10, 0)
    });
    const id = created.body.booking._id;
    await request(app).put(`/api/bookings/${id}/cancel`);
    const res = await request(app).put(`/api/bookings/${id}/cancel`);
    expect(res.status).toBe(400);
  });

  test('PUT /api/bookings/:id/cancel — allows cancelling multiple bookings for same resource', async () => {
    const b1 = await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Alice',
      start: utcTime(9, 0), end: utcTime(9, 30)
    });
    const b2 = await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Bob',
      start: utcTime(10, 0), end: utcTime(10, 30)
    });
    const c1 = await request(app).put(`/api/bookings/${b1.body.booking._id}/cancel`);
    const c2 = await request(app).put(`/api/bookings/${b2.body.booking._id}/cancel`);
    expect(c1.status).toBe(200);
    expect(c2.status).toBe(200);
    expect(c2.body.booking.status).toBe('cancelled');
  });

  test('GET /api/bookings — lists all bookings', async () => {
    await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Alice',
      start: utcTime(9, 0), end: utcTime(10, 0)
    });
    const res = await request(app).get('/api/bookings');
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
  });

  test('GET /api/bookings?resourceId= — filters by resource', async () => {
    const r2 = await request(app).post('/api/resources').send({
      name: 'Room 3', type: 'lab', capacity: 4
    });
    await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Alice',
      start: utcTime(9, 0), end: utcTime(10, 0)
    });
    await request(app).post('/api/bookings').send({
      resourceId: r2.body._id, userName: 'Bob',
      start: utcTime(9, 0), end: utcTime(10, 0)
    });
    const res = await request(app).get(`/api/bookings?resourceId=${rid}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].resourceId._id).toBe(rid);
  });

  test('GET /api/bookings/:id — returns single booking', async () => {
    const created = await request(app).post('/api/bookings').send({
      resourceId: rid, userName: 'Alice',
      start: utcTime(9, 0), end: utcTime(10, 0)
    });
    const id = created.body.booking._id;
    const res = await request(app).get(`/api/bookings/${id}`);
    expect(res.status).toBe(200);
    expect(res.body._id).toBe(id);
  });

  test('POST /api/bookings — missing required fields returns 400', async () => {
    const res = await request(app).post('/api/bookings').send({ userName: 'Alice' });
    expect(res.status).toBe(400);
  });

  test('POST /api/bookings — invalid resourceId format returns 400', async () => {
    const res = await request(app).post('/api/bookings').send({
      resourceId: 'not-an-id', userName: 'Alice',
      start: utcTime(9, 0), end: utcTime(10, 0)
    });
    expect(res.status).toBe(400);
  });

  test('Health check endpoint', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});
