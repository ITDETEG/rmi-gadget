import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { FlatList, View, Platform } from 'react-native';

import { MovimentoRow } from '@/components/rows';
import { Button, Card, Chips, Divider, EmptyState, HeaderButton, Loading, Row, T, WebSearch } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { deleteMovimento, listMovimenti, listPrestitiAperti, TIPI_MOVIMENTO } from '@/data/api';
import { useAzione } from '@/hooks/use-azione';
import { useQuery } from '@/hooks/use-query';
import { useTheme } from '@/hooks/use-theme';
import { formatDate, formatMoney } from '@/lib/format';
import type { MovimentoEsteso, TipoMovimento } from '@/lib/types';
import { useData } from '@/providers/data-provider';
import { avviso } from '@/lib/dialog';

type Filtro = 'tutti' | 'prestiti-aperti' | TipoMovimento;

export default function Movimenti() {
  const c = useTheme();
  const { valuta } = useData();
  const { esegui } = useAzione();
  const [filtro, setFiltro] = useState<Filtro>('tutti');
  const [cerca, setCerca] = useState('');

  const tipo = filtro !== 'tutti' && filtro !== 'prestiti-aperti' ? filtro : undefined;
  const { data: movimenti, loading } = useQuery(
    (db) => (filtro === 'prestiti-aperti' ? Promise.resolve([]) : listMovimenti(db, { tipo, testo: cerca, limite: 500 })),
    [filtro, cerca],
  );
  const { data: prestiti } = useQuery(
    (db) => (filtro === 'prestiti-aperti' ? listPrestitiAperti(db) : Promise.resolve([])),
    [filtro],
  );

  const totaleVendite =
    filtro === 'vendita' ? (movimenti ?? []).reduce((t, m) => t + m.quantita * m.prezzo_unitario, 0) : null;

  function opzioni(m: MovimentoEsteso) {
    avviso(`${TIPI_MOVIMENTO[m.tipo].breve} — ${m.gadget_nome}`, `${formatDate(m.data)} · ${m.quantita} pz`, [
      { text: 'Chiudi', style: 'cancel' },
      { text: 'Apri gadget', onPress: () => router.push(`/gadget/${m.gadget_id}`) },
      {
        text: 'Elimina',
        style: 'destructive',
        onPress: () => esegui((db) => deleteMovimento(db, m.id)),
      },
    ]);
  }

  const header = (
    <View style={{ gap: Spacing.two, marginBottom: Spacing.two }}>
      <WebSearch value={cerca} onChange={setCerca} placeholder="Cerca destinatario, gadget, note" />
      <Chips
        wrap={false}
        value={filtro}
        onChange={setFiltro}
        options={[
          { value: 'tutti', label: 'Tutti' },
          { value: 'vendita', label: 'Vendite' },
          { value: 'omaggio', label: 'Omaggi' },
          { value: 'prestito', label: 'Prestiti' },
          { value: 'prestiti-aperti', label: 'Da restituire' },
          { value: 'carico', label: 'Carichi' },
          { value: 'reso', label: 'Resi' },
          { value: 'rettifica', label: 'Rettifiche' },
        ]}
      />
      {totaleVendite !== null ? (
        <T variant="callout" secondary>
          {movimenti?.length ?? 0} vendite · totale {formatMoney(totaleVendite, valuta)}
        </T>
      ) : null}
    </View>
  );

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => <HeaderButton title="Nuovo" onPress={() => router.push('/movimento-form')} />,
          // Su web la ricerca è una casella nella lista (WebSearch).
          headerSearchBarOptions: Platform.OS === 'web' ? undefined : {
            placeholder: 'Cerca destinatario, gadget, note',
            onChangeText: (e) => setCerca(e.nativeEvent.text),
            hideWhenScrolling: false,
          },
        }}
      />
      {filtro === 'prestiti-aperti' ? (
        <FlatList
          style={{ flex: 1, backgroundColor: c.background }}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={{ padding: Spacing.three, gap: Spacing.two, paddingBottom: Spacing.six }}
          data={prestiti ?? []}
          keyExtractor={(p) => String(p.id)}
          ListHeaderComponent={header}
          ListEmptyComponent={<EmptyState title="Nessun prestito aperto" text="Tutti i pezzi prestati sono rientrati." />}
          renderItem={({ item: p }) => (
            <Card>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T variant="headline">{p.destinatario}</T>
                  <T variant="callout">{p.gadget_nome}</T>
                  <T variant="caption" secondary>
                    Dal {formatDate(p.data)} · {p.da_restituire} di {p.quantita} da restituire
                  </T>
                </View>
                <Button
                  title="Reso"
                  variant="secondary"
                  onPress={() =>
                    router.push({
                      pathname: '/movimento-form',
                      params: { tipo: 'reso', gadgetId: String(p.gadget_id), prestitoId: String(p.id) },
                    })
                  }
                />
              </Row>
            </Card>
          )}
        />
      ) : (
        <FlatList
          style={{ flex: 1, backgroundColor: c.background }}
          contentInsetAdjustmentBehavior="automatic"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ padding: Spacing.three, paddingBottom: Spacing.six }}
          data={movimenti ?? []}
          keyExtractor={(m) => String(m.id)}
          ListHeaderComponent={header}
          ItemSeparatorComponent={Divider}
          ListEmptyComponent={loading ? <Loading /> : <EmptyState title="Nessun movimento" />}
          renderItem={({ item, index }) => (
            <View
              style={{
                backgroundColor: c.card,
                borderTopLeftRadius: index === 0 ? Radius.lg : 0,
                borderTopRightRadius: index === 0 ? Radius.lg : 0,
                borderBottomLeftRadius: index === (movimenti?.length ?? 0) - 1 ? Radius.lg : 0,
                borderBottomRightRadius: index === (movimenti?.length ?? 0) - 1 ? Radius.lg : 0,
                overflow: 'hidden',
              }}>
              <MovimentoRow m={item} valuta={valuta} onPress={() => opzioni(item)} />
            </View>
          )}
        />
      )}
    </>
  );
}
