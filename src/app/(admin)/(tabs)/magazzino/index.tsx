import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, View, Platform } from 'react-native';

import { GadgetRow } from '@/components/rows';
import { Button, Chips, EmptyState, HeaderButton, Loading, T, WebSearch } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { listGadget } from '@/data/api';
import { useQuery } from '@/hooks/use-query';
import { useTheme } from '@/hooks/use-theme';
import { useData } from '@/providers/data-provider';

type Filtro = 'tutti' | 'basse' | 'prestito' | 'archiviati';

export default function Magazzino() {
  const c = useTheme();
  const { valuta } = useData();
  const [cerca, setCerca] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('tutti');
  const { data, loading } = useQuery((db) => listGadget(db, { includiArchiviati: true }));

  const lista = useMemo(() => {
    const q = cerca.trim().toLowerCase();
    return (data ?? []).filter((g) => {
      if (filtro === 'archiviati' ? !g.archiviato : g.archiviato) return false;
      if (filtro === 'basse' && g.giacenza > g.soglia_minima) return false;
      if (filtro === 'prestito' && g.in_prestito <= 0) return false;
      if (!q) return true;
      return [g.nome, g.categoria, g.codice, g.descrizione].some((v) => v.toLowerCase().includes(q));
    });
  }, [data, cerca, filtro]);

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => <HeaderButton title="Nuovo" onPress={() => router.push('/gadget-form')} />,
          // Su web la ricerca è una casella nella lista (WebSearch).
          headerSearchBarOptions: Platform.OS === 'web' ? undefined : {
            placeholder: 'Cerca gadget, categoria, codice',
            onChangeText: (e) => setCerca(e.nativeEvent.text),
            hideWhenScrolling: false,
          },
        }}
      />
      <FlatList
        style={{ flex: 1, backgroundColor: c.background }}
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ padding: Spacing.three, gap: Spacing.two, paddingBottom: Spacing.six }}
        data={lista}
        keyExtractor={(g) => String(g.id)}
        ListHeaderComponent={
          <View style={{ marginBottom: Spacing.two }}>
            <WebSearch value={cerca} onChange={setCerca} placeholder="Cerca gadget, categoria, codice" />
            <Chips
              wrap={false}
              value={filtro}
              onChange={setFiltro}
              options={[
                { value: 'tutti', label: 'Tutti' },
                { value: 'basse', label: 'Scorte basse' },
                { value: 'prestito', label: 'In prestito' },
                { value: 'archiviati', label: 'Archiviati' },
              ]}
            />
          </View>
        }
        renderItem={({ item }) => (
          <GadgetRow g={item} valuta={valuta} onPress={() => router.push(`/gadget/${item.id}`)} />
        )}
        ListEmptyComponent={
          loading ? (
            <Loading />
          ) : data?.length ? (
            <EmptyState title="Nessun risultato" text="Prova a cambiare filtro o ricerca." />
          ) : (
            <EmptyState
              title="Magazzino vuoto"
              text="Aggiungi il primo gadget (patch, coin, magliette, crest…) con la quantità iniziale."
              action={<Button title="Aggiungi gadget" onPress={() => router.push('/gadget-form')} />}
            />
          )
        }
        ListFooterComponent={
          lista.length ? (
            <T variant="caption" secondary style={{ textAlign: 'center', marginTop: Spacing.two }}>
              {lista.length} gadget · {lista.reduce((t, g) => t + g.giacenza, 0)} pezzi
            </T>
          ) : undefined
        }
      />
    </>
  );
}
