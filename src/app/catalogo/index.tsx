import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Platform, Pressable, useWindowDimensions, View } from 'react-native';

import { GadgetFoto } from '@/components/gadget-foto';
import { Badge, EmptyState, Loading, Row, T, WebSearch } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { listCatalogo } from '@/data/api';
import { useQuery } from '@/hooks/use-query';
import { useTheme } from '@/hooks/use-theme';
import { formatMoney } from '@/lib/format';
import { useData } from '@/providers/data-provider';

/**
 * Front-end acquirenti (prima versione): catalogo in sola lettura + richiesta d'acquisto.
 * Non mostra costi, margini né quantità esatte: solo la disponibilità.
 */
export default function Catalogo() {
  const c = useTheme();
  const { valuta } = useData();
  const [cerca, setCerca] = useState('');
  const { width } = useWindowDimensions();
  const colonne = width >= 900 ? 4 : width >= 600 ? 3 : 2;
  const { data, loading } = useQuery((db) => listCatalogo(db));

  const lista = useMemo(() => {
    const q = cerca.trim().toLowerCase();
    return (data ?? []).filter((g) => !q || [g.nome, g.categoria, g.descrizione].some((v) => v.toLowerCase().includes(q)));
  }, [data, cerca]);

  return (
    <>
      <Stack.Screen
        options={{
          // Su web la ricerca è una casella nella lista (WebSearch).
          headerSearchBarOptions: Platform.OS === 'web' ? undefined : {
            placeholder: 'Cerca nel catalogo',
            onChangeText: (e) => setCerca(e.nativeEvent.text),
            hideWhenScrolling: false,
          },
        }}
      />
      <FlatList
        style={{ flex: 1, backgroundColor: c.background }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: Spacing.three, gap: Spacing.two, paddingBottom: Spacing.six }}
        data={lista}
        keyExtractor={(g) => String(g.id)}
        ListHeaderComponent={<WebSearch value={cerca} onChange={setCerca} placeholder="Cerca nel catalogo" />}
        key={`colonne-${colonne}`}
        numColumns={colonne}
        columnWrapperStyle={{ gap: Spacing.two }}
        ListEmptyComponent={loading ? <Loading /> : <EmptyState title="Catalogo vuoto" text="Al momento non ci sono gadget disponibili." />}
        renderItem={({ item: g }) => {
          const disponibile = g.stato !== 'esaurito';
          return (
            <Pressable
              onPress={() => router.push(`/catalogo/${g.id}`)}
              style={({ pressed }) => ({
                flex: 1,
                maxWidth: `${100 / colonne}%`,
                backgroundColor: pressed ? c.backgroundSelected : c.card,
                borderRadius: Radius.lg,
                borderCurve: 'continuous',
                borderWidth: 0.5,
                borderColor: c.border,
                padding: Spacing.three,
                gap: Spacing.two,
              })}>
              <View>
                <GadgetFoto foto={g.foto} nome={g.nome} />
                {g.foto_extra.length > 0 ? (
                  <View style={{ position: 'absolute', right: 6, bottom: 6 }}>
                    <Badge label={`${g.foto_extra.length + 1} foto`} />
                  </View>
                ) : null}
              </View>
              <T variant="headline" numberOfLines={2}>
                {g.nome}
              </T>
              {g.categoria ? (
                <T variant="caption" secondary numberOfLines={1}>
                  {g.categoria}
                </T>
              ) : null}
              <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <T variant="headline" color={c.accent}>
                  {formatMoney(g.prezzo_vendita, valuta)}
                </T>
                <Badge label={disponibile ? 'Disponibile' : 'Esaurito'} tone={disponibile ? 'success' : 'neutral'} />
              </Row>
            </Pressable>
          );
        }}
      />
    </>
  );
}
