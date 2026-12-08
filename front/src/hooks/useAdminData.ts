import { useCallback, useEffect, useRef, useState } from 'react';
import { useNotification } from './useNotification';

// Loads data for an admin page and reloads whenever `deps` change.
export const useAdminData = <T,>(load: () => Promise<T>, deps: unknown[], errorMessage: string) => {
  const { showError } = useNotification();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const loadRef = useRef(load);
  loadRef.current = load;
  const requestId = useRef(0);

  const reload = useCallback(async (options: { silent?: boolean } = {}) => {
    const id = ++requestId.current;
    if (!options.silent) {
      setLoading(true);
    }

    try {
      const result = await loadRef.current();
      // Ignore responses that were overtaken by a newer request.
      if (id === requestId.current) {
        setData(result);
      }
    } catch (error) {
      if (id === requestId.current && !options.silent) {
        showError(error instanceof Error ? error.message : errorMessage);
      }
    } finally {
      if (id === requestId.current) {
        setLoading(false);
      }
    }
  }, [showError, errorMessage]);

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload, ...deps]);

  return { data, setData, loading, reload };
};
