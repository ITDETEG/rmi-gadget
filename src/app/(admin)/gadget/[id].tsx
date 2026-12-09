import { router, Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { FotoGalleria } from '@/components/foto-galleria';
import { GadgetFoto } from '@/components/gadget-foto';
import { MovimentoRow, statoScorta } from '@/components/rows';
import { Badge, Button, Card, Divider, HeaderButton, Loading, Row, Screen, SectionTitle, StatTile, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import {
  deleteMovimento,
  getGadget,
  getStatistiche,
  listMovimenti,
  listPrestitiAperti,
  setArchiviato,
  TIPI_MOVIMENTO,
} from '@/data/api';
import { useAzione } from '@/hooks/use-azione';
import { useQuery } from '@/hooks/use-query';
import { useTheme } from '@/hooks/use-theme';
import { formatDate, formatInt, formatMoney } from '@/lib/format';
import type { MovimentoEsteso, TipoMovimento } from '@/lib/types';
import { useData } from '@/providers/data-provider';
import { avviso } from '@/lib/dialog';

const AZIONI: TipoMovimento[] = ['vendita', 'omaggio', 'prestito', 'carico', 'rettifica'];

export default function DettaglioGadget() {
  const c = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const gadgetId = Number(id);
  const { valuta } = useData();
  const { esegui } = useAzione();

  const { data: g, loading } = useQuery((db) => getGadget(db, gadgetId), [gadgetId]);
  const { data: s } = useQuery((db) => getStatistiche(db, {}, gadgetId), [gadgetId]);
  const { data: prestiti } = useQuery((db) => listPrestitiAperti(db, gadgetId), [gadgetId]);
  const { data: movimenti } = useQuery((db) => listMovimenti(db, { gadgetId }), [gadgetId]);

  if (loading && !g) return <Loading />;
  if (!g) return <T style={{ padding: Spacing.three }}>Gadget non trovato.</T>;

  const m = (n: number) => formatMoney(n, valuta);
  const stato = statoScorta(g);
  const nuovo = (tipo: TipoMovimento, extra: Record<string, string> = {}) =>
    router.push({ pathname: '/movimento-form', params: { tipo, gadgetId: String(g.id), ...extra } });

  function opzioniMovimento(mv: MovimentoEsteso) {
    avviso(
      `${TIPI_MOVIMENTO[mv.tipo].breve} del ${formatDate(mv.data)}`,
      [
        `Quantità: ${mv.quantita}`,
        mv.destinatario && `Destinatario: ${mv.destinatario}`,
        mv.note && `Note: ${mv.note}`,
        mv.creato_da && `Registrato da: ${mv.creato_da}`,
      ]
        .filter(Boolean)
        .join('\n'),
      [
        { text: 'Chiudi', style: 'cancel' },
        {
          text: 'Elimina movimento',
          style: 'destructive',
          onPress: () =>
            avviso('Eliminare il movimento?', 'La giacenza e i totali verranno ricalcolati.', [
              { text: 'Annulla', style: 'cancel' },
              { text: 'Elimina', style: 'destructive', onPress: () => esegui((db) => deleteMovimento(db, mv.id)) },
            ]),
        },
      ],
    );
  }

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: g.nome,
          headerRight: () => (
            <HeaderButton title="Modifica" onPress={() => router.push({ pathname: '/gadget-form', params: { id: String(g.id) } })} />
          ),
        }}
      />

      <Card style={{ gap: Spacing.two }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }} gap={Spacing.three}>
          <GadgetFoto foto={g.foto} nome={g.nome} size={84} />
          <View style={{ flex: 1, gap: Spacing.one }}>
            <T variant="title">{g.nome}</T>
            <T secondary variant="callout">
              {[g.categoria, g.codice].filter(Boolean).join(' · ') || 'Senza categoria'}
            </T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T variant="largeTitle" style={{ fontVariant: ['tabular-nums'] }}>
              {formatInt(g.giacenza)}
            </T>
            <T variant="caption" secondary>
              pezzi
            </T>
          </View>
        </Row>
        {g.foto_extra.length > 0 ? (
          <View style={{ marginVertical: Spacing.two }}>
            <FotoGalleria foto={[g.foto, ...g.foto_extra]} nome={g.nome} maxLato={320} />
          </View>
        ) : null}
        <Row gap={Spacing.two} style={{ flexWrap: 'wrap' }}>
          <Badge label={stato.label} tone={stato.tone} />
          <Badge label={`Soglia minima ${g.soglia_minima}`} />
          {g.visibile_catalogo ? <Badge label="Nel catalogo" tone="info" /> : <Badge label="Non in catalogo" />}
          {g.archiviato ? <Badge label="Archiviato" tone="danger" /> : null}
        </Row>
        {g.descrizione ? <T variant="callout">{g.descrizione}</T> : null}
        <Divider />
        <Row style={{ justifyContent: 'space-between' }}>
          <T secondary variant="callout">Costo di realizzazione</T>
          <T variant="callout">{m(g.costo_unitario)} cad.</T>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T secondary variant="callout">Prezzo di vendita</T>
          <T variant="callout">{m(g.prezzo_vendita)} cad.</T>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T secondary variant="callout">Margine unitario</T>
          <T variant="callout" color={g.prezzo_vendita - g.costo_unitario >= 0 ? c.success : c.danger}>
            {m(g.prezzo_vendita - g.costo_unitario)}
          </T>
        </Row>
      </Card>

      <SectionTitle>Registra</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two }}>
        {AZIONI.map((t) => (
          <Button
            key={t}
            title={TIPI_MOVIMENTO[t].breve}
            variant={t === 'vendita' ? 'primary' : 'secondary'}
            style={{ flexGrow: 1, flexBasis: '30%' }}
            onPress={() => nuovo(t)}
          />
        ))}
      </View>

      {prestiti && prestiti.length > 0 ? (
        <>
          <SectionTitle>Prestiti da restituire</SectionTitle>
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {prestiti.map((p, i) => (
              <View key={p.id}>
                {i > 0 ? <Divider /> : null}
                <Row style={{ padding: Spacing.three, justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <T variant="headline">{p.destinatario}</T>
                    <T variant="caption" secondary>
                      Dal {formatDate(p.data)} · {p.da_restituire} di {p.quantita} da restituire
                    </T>
                  </View>
                  <Button
                    title="Reso"
                    variant="secondary"
                    onPress={() => nuovo('reso', { prestitoId: String(p.id) })}
                  />
                </Row>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <SectionTitle>Guadagno su questo gadget (da sempre)</SectionTitle>
      {s ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two }}>
          <StatTile label="Ricavi" value={m(s.ricavi)} sub={`${s.pezziVenduti} venduti`} tone="accent" />
          <StatTile
            label="Utile netto"
            value={m(s.utileNetto)}
            sub={`Spese ${m(s.speseTotali)}`}
            tone={s.utileNetto >= 0 ? 'positive' : 'negative'}
          />
          <StatTile label="Omaggi" value={formatInt(s.pezziOmaggio)} sub={`Costo ${m(s.costoOmaggi)}`} />
          <StatTile label="Prodotti/acquistati" value={formatInt(s.pezziCaricati)} sub={`Costo ${m(s.speseRealizzazione)}`} />
        </View>
      ) : null}

      <SectionTitle>Storico movimenti</SectionTitle>
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {movimenti?.length ? (
          movimenti.map((mv, i) => (
            <View key={mv.id}>
              {i > 0 ? <Divider /> : null}
              <MovimentoRow m={mv} valuta={valuta} mostraGadget={false} onPress={() => opzioniMovimento(mv)} />
            </View>
          ))
        ) : (
          <T secondary style={{ padding: Spacing.three }}>
            Nessun movimento.
          </T>
        )}
      </Card>

      <View style={{ marginTop: Spacing.four }}>
        <Button
          title={g.archiviato ? 'Ripristina gadget' : 'Archivia gadget'}
          variant={g.archiviato ? 'secondary' : 'danger'}
          onPress={() =>
            g.archiviato
              ? esegui((db) => setArchiviato(db, g.id, false))
              : avviso(
                  'Archiviare il gadget?',
                  'Non comparirà più in magazzino e nel catalogo, ma lo storico e i totali restano.',
                  [
                    { text: 'Annulla', style: 'cancel' },
                    {
                      text: 'Archivia',
                      style: 'destructive',
                      onPress: () => esegui((db) => setArchiviato(db, g.id, true)),
                    },
                  ],
                )
          }
        />
      </View>
    </Screen>
  );
}
