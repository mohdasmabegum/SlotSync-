import { useState, useEffect } from 'react';
import { getResources } from '../services/api.js';

export function useResources() {
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    getResources()
      .then(setResources)
      .catch(e => setError(e.response?.data?.error || e.message))
      .finally(() => setLoading(false));
  }, []);

  return { resources, loading, error };
}
