import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({ baseURL });

// Stable timezone offset for the session (minutes behind UTC; e.g. UTC+1 → -60)
const TZ_OFFSET = new Date().getTimezoneOffset();

// Resources
export const getResources       = (params) => api.get('/resources', { params }).then(r => r.data);
export const getResource        = (id)     => api.get(`/resources/${id}`).then(r => r.data);
export const createResource     = (data)   => api.post('/resources', data).then(r => r.data);
export const updateResource     = (id, d)  => api.put(`/resources/${id}`, d).then(r => r.data);
export const deactivateResource = (id)     => api.delete(`/resources/${id}`).then(r => r.data);
export const reactivateResource = (id)     => api.put(`/resources/${id}/reactivate`).then(r => r.data);

// Bookings
export const getBookings    = (params) => api.get('/bookings', { params }).then(r => r.data);
export const getBooking     = (id)     => api.get(`/bookings/${id}`).then(r => r.data);
export const createBooking  = (data)   => api.post('/bookings', data).then(r => r.data);
export const confirmBooking = (id)     => api.put(`/bookings/${id}/confirm`).then(r => r.data);
export const cancelBooking  = (id)     => api.put(`/bookings/${id}/cancel`).then(r => r.data);

// Availability — always include tzOffset so server generates slots for the correct local day
export const getAvailability = (resourceId, date) =>
  api.get('/bookings/availability', { params: { resourceId, date, tzOffset: TZ_OFFSET } }).then(r => r.data);

export const getWeekAvailability = (resourceId, startDate) =>
  api.get('/bookings/availability/week', { params: { resourceId, startDate, tzOffset: TZ_OFFSET } }).then(r => r.data);

// Maintenance
export const releaseExpired = () => api.post('/bookings/release-expired').then(r => r.data);

export { TZ_OFFSET };
