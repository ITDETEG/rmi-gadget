import { router } from 'expo-router';
import { useEffect, useRef } from 'react';

import { contaRichiesteInAttesa } from '@/data/api';
import { supabase } from '@/data/supabase';
import { avviso } from '@/lib/dialog';
import { notifica } from '@/lib/notifications';
import { useData } from '@/providers/data-provider';

/**
 * Nel pannello admin:
 *  - all'apertura, se ci sono richieste in attesa, mostra un avviso;
 *  - quando un acquirente invia una richiesta, mostra subito un popup (e una notifica di sistema
 *    se l'app è in secondo piano) grazie a Supabase Realtime.
 */
export function useAvvisiRichieste() {
  const { aggiorna, notificheAttive } = useData();
  const notificheRef = useRef(notificheAttive);
  notificheRef.current = notificheAttive;
  const avvisatoAllApertura = useRef(false);

  useEffect(() => {
    if (avvisatoAllApertura.current) return;
    avvisatoAllApertura.current = true;
    contaRichiesteInAttesa(supabase)
      .then((n) => {
        if (n > 0)
          avviso(
            n === 1 ? 'Hai 1 richiesta in attesa' : `Hai ${n} richieste in attesa`,
            'Arrivate dal catalogo acquirenti.',
            [
              { text: 'Più tardi', style: 'cancel' },
              { text: 'Vedi le richieste', onPress: () => router.navigate('/richieste') },
            ],
          );
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const canale = supabase
      .channel('richieste-nuove')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'richieste' }, async (payload) => {
        const r = payload.new as { gadget_id: number; quantita: number; nome: string };
        aggiorna();
        let gadget = 'un gadget';
        const { data } = await supabase.from('gadget').select('nome').eq('id', r.gadget_id).maybeSingle();
        if (data?.nome) gadget = data.nome;
        const testo = `${r.nome} chiede ${r.quantita} × ${gadget}.`;
        if (notificheRef.current) void notifica('Nuova richiesta dal catalogo', testo);
        avviso('Nuova richiesta', testo, [
          { text: 'Chiudi', style: 'cancel' },
          { text: 'Vedi', onPress: () => router.navigate('/richieste') },
        ]);
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(canale);
    };
  }, [aggiorna]);
}
