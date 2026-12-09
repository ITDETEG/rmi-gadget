import * as Haptics from 'expo-haptics';
import { useCallback, useState } from 'react';
import { Platform } from 'react-native';

import { isErroreValidazione } from '@/data/api';
import { supabase, type Backend } from '@/data/supabase';
import { avviso } from '@/lib/dialog';
import { useData } from '@/providers/data-provider';

/**
 * Esegue una scrittura: gestisce stato di attesa, errori,
 * feedback aptico e aggiornamento automatico delle schermate.
 */
export function useAzione() {
  const { aggiorna } = useData();
  const [inCorso, setInCorso] = useState(false);

  const esegui = useCallback(
    async <T>(fn: (db: Backend) => Promise<T>): Promise<T | undefined> => {
      setInCorso(true);
      try {
        const r = await fn(supabase);
        aggiorna();
        if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        return r;
      } catch (e) {
        if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        const msg = isErroreValidazione(e)
          ? e.message
          : `Operazione non riuscita: ${e instanceof Error ? e.message : e}`;
        avviso('Attenzione', msg);
        return undefined;
      } finally {
        setInCorso(false);
      }
    },
    [aggiorna],
  );

  return { esegui, inCorso };
}
