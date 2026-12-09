import { useCallback, useEffect, useState, type DependencyList } from 'react';

import { supabase, type Backend } from '@/data/supabase';
import { useData } from '@/providers/data-provider';

/**
 * Esegue una lettura e la ripete automaticamente quando i dati cambiano
 * (versione del DataProvider) o cambiano le dipendenze.
 */
export function useQuery<T>(fn: (db: Backend) => Promise<T>, deps: DependencyList = []) {
  const { versione } = useData();
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(() => fn(supabase), deps);

  useEffect(() => {
    let attivo = true;
    setLoading(true);
    run()
      .then((r) => {
        if (attivo) {
          setData(r);
          setError(null);
        }
      })
      .catch((e) => attivo && setError(e instanceof Error ? e : new Error(String(e))))
      .finally(() => attivo && setLoading(false));
    return () => {
      attivo = false;
    };
  }, [run, versione]);

  return { data, error, loading };
}
