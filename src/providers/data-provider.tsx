import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { getImpostazioni, getValuta, setImpostazione } from '@/data/api';
import { supabase } from '@/data/supabase';
import type { Valuta } from '@/lib/format';

interface DataContextValue {
  /** Cresce a ogni scrittura: le schermate lo usano per ricaricare i dati. */
  versione: number;
  aggiorna: () => void;
  valuta: Valuta;
  notificheAttive: boolean;
  setValuta: (v: Valuta) => Promise<void>;
  setNotificheAttive: (v: boolean) => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children, admin }: { children: ReactNode; admin: boolean }) {
  const [versione, setVersione] = useState(0);
  const [valuta, setValutaState] = useState<Valuta>('USD');
  const [imp, setImp] = useState<Record<string, string>>({});

  const aggiorna = useCallback(() => setVersione((v) => v + 1), []);

  useEffect(() => {
    getValuta(supabase)
      .then((v) => setValutaState(v === 'EUR' ? 'EUR' : 'USD'))
      .catch(() => {});
    if (admin) getImpostazioni(supabase).then(setImp).catch(() => {});
  }, [versione, admin]);

  const value = useMemo<DataContextValue>(
    () => ({
      versione,
      aggiorna,
      valuta,
      notificheAttive: imp.notifiche !== '0',
      setValuta: async (v) => {
        await setImpostazione(supabase, 'valuta', v);
        aggiorna();
      },
      setNotificheAttive: async (v) => {
        await setImpostazione(supabase, 'notifiche', v ? '1' : '0');
        aggiorna();
      },
    }),
    [versione, aggiorna, valuta, imp],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData deve essere usato dentro DataProvider');
  return ctx;
}
