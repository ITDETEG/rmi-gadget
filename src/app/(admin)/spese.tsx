import { router, Stack } from 'expo-router';
import { View } from 'react-native';

import { Card, Divider, EmptyState, HeaderButton, Row, Screen, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { deleteSpesa, listSpese } from '@/data/api';
import { useAzione } from '@/hooks/use-azione';
import { useQuery } from '@/hooks/use-query';
import { formatDate, formatMoney } from '@/lib/format';
import { useData } from '@/providers/data-provider';
import { avviso } from '@/lib/dialog';

export default function Spese() {
  const { valuta } = useData();
  const { esegui } = useAzione();
  const { data } = useQuery((db) => listSpese(db));
  const totale = (data ?? []).reduce((t, s) => t + s.importo, 0);

  return (
    <Screen>
      <Stack.Screen
        options={{ headerRight: () => <HeaderButton title="Aggiungi" onPress={() => router.push('/spesa-form')} /> }}
      />
      <T variant="callout" secondary style={{ marginBottom: Spacing.three }}>
        Costi non legati al singolo pezzo (grafica, stampi, spedizioni, dogana). Vengono sottratti dall’utile netto. Il
        costo dei pezzi si registra invece con i carichi.
      </T>
      {data && data.length > 0 ? (
        <>
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {data.map((s, i) => (
              <View key={s.id}>
                {i > 0 ? <Divider /> : null}
                <Row
                  style={{ padding: Spacing.three, justifyContent: 'space-between' }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T variant="headline">{s.descrizione}</T>
                    <T variant="caption" secondary>
                      {formatDate(s.data)}
                      {s.gadget_nome ? ` · ${s.gadget_nome}` : ''}
                    </T>
                  </View>
                  <T
                    variant="headline"
                    onPress={() =>
                      avviso('Eliminare la spesa?', s.descrizione, [
                        { text: 'Annulla', style: 'cancel' },
                        { text: 'Elimina', style: 'destructive', onPress: () => esegui((db) => deleteSpesa(db, s.id)) },
                      ])
                    }>
                    {formatMoney(s.importo, valuta)}
                  </T>
                </Row>
              </View>
            ))}
          </Card>
          <T variant="headline" style={{ textAlign: 'right', marginTop: Spacing.three }}>
            Totale {formatMoney(totale, valuta)}
          </T>
          <T variant="caption" secondary style={{ textAlign: 'right' }}>
            Tocca un importo per eliminarlo.
          </T>
        </>
      ) : (
        <EmptyState title="Nessuna spesa extra" />
      )}
    </Screen>
  );
}
