import { useState, useEffect, useCallback, useRef } from 'react';
import { getBookings, confirmBooking, cancelBooking, TZ_OFFSET } from '../services/api.js';

export function useBookings(params) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);
  // Stable serialised key — avoids re-fetch on every render
  const paramsKey = JSON.stringify(params);
  const paramsKeyRef = useRef(paramsKey);
  paramsKeyRef.current = paramsKey;

  const fetch = useCallback(() => {
    setLoading(true);
    setError(null);
    getBookings({ ...JSON.parse(paramsKeyRef.current), tzOffset: TZ_OFFSET })
      .then(setBookings)
      .catch(e => setError(e.response?.data?.error || e.message))
      .finally(() => setLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-fetch when params change
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetch(); }, [paramsKey]);

  // confirm/cancel propagate errors to callers
  const confirm = async (id) => {
    await confirmBooking(id);
    fetch();
  };

  const cancel = async (id) => {
    await cancelBooking(id);
    fetch();
  };

  return { bookings, loading, error, refetch: fetch, confirm, cancel };
}
