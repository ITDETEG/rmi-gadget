import { useState } from 'react';
import { FlatList, View } from 'react-native';

import { Badge, Button, Card, Chips, EmptyState, Loading, Row, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { evadiRichiesta, listRichieste, rifiutaRichiesta } from '@/data/api';
import { useAzione } from '@/hooks/use-azione';
import { useQuery } from '@/hooks/use-query';
import { useTheme } from '@/hooks/use-theme';
import { formatDate, formatMoney, today } from '@/lib/format';
import { notificaScortaBassa } from '@/lib/notifications';
import type { RichiestaEstesa, StatoRichiesta } from '@/lib/types';
import { useData } from '@/providers/data-provider';
import { avviso } from '@/lib/dialog';

const STATI: Record<StatoRichiesta, { label: string; tone: 'warning' | 'success' | 'neutral' }> = {
  in_attesa: { label: 'In attesa', tone: 'warning' },
  evasa: { label: 'Evasa', tone: 'success' },
  rifiutata: { label: 'Rifiutata', tone: 'neutral' },
};

export default function Richieste() {
  const c = useTheme();
  const { valuta, notificheAttive } = useData();
  const { esegui } = useAzione();
  const [filtro, setFiltro] = useState<'in_attesa' | 'tutte'>('in_attesa');
  const { data, loading } = useQuery(
    (db) => listRichieste(db, filtro === 'tutte' ? undefined : 'in_attesa'),
    [filtro],
  );

  function evadi(r: RichiestaEstesa) {
    avviso(
      'Evadere la richiesta?',
      `Verrà registrata la vendita di ${r.quantita} × ${r.gadget_nome} a ${r.nome} per ${formatMoney(
        r.quantita * r.prezzo_vendita,
        valuta,
      )}.`,
      [
        { text: 'Annulla', style: 'cancel' },
        {
          text: 'Evadi',
          onPress: async () => {
            const esito = await esegui((db) => evadiRichiesta(db, r.id, r.prezzo_vendita, today()));
            if (esito?.scortaBassa && notificheAttive)
              void notificaScortaBassa(esito.gadget.nome, esito.giacenzaDopo, esito.gadget.soglia_minima);
          },
        },
      ],
    );
  }

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: c.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: Spacing.three, gap: Spacing.two, paddingBottom: Spacing.six }}
      data={data ?? []}
      keyExtractor={(r) => String(r.id)}
      ListHeaderComponent={
        <View style={{ gap: Spacing.two, marginBottom: Spacing.two }}>
          <Chips
            value={filtro}
            onChange={setFiltro}
            options={[
              { value: 'in_attesa', label: 'Da gestire' },
              { value: 'tutte', label: 'Tutte' },
            ]}
          />
          <T variant="caption" secondary>
            Richieste inviate dal catalogo. Evadendole si registra automaticamente la vendita.
          </T>
        </View>
      }
      ListEmptyComponent={
        loading ? <Loading /> : <EmptyState title="Nessuna richiesta" text="Le richieste dal catalogo compariranno qui." />
      }
      renderItem={({ item: r }) => {
        const insufficiente = r.stato === 'in_attesa' && r.quantita > r.giacenza;
        return (
          <Card style={{ gap: Spacing.two }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="headline">
                  {r.quantita} × {r.gadget_nome}
                </T>
                <T variant="callout">{r.nome}</T>
                <T variant="caption" secondary selectable>
                  {r.contatto} · {formatDate(r.data)}
                </T>
                {r.note ? (
                  <T variant="caption" secondary>
                    “{r.note}”
                  </T>
                ) : null}
              </View>
              <Badge label={STATI[r.stato].label} tone={STATI[r.stato].tone} />
            </Row>
            <T variant="caption" secondary>
              Importo a listino: {formatMoney(r.quantita * r.prezzo_vendita, valuta)} · disponibili {r.giacenza}
            </T>
            {insufficiente ? (
              <T variant="caption" color={c.danger}>
                Scorta insufficiente per evadere la richiesta.
              </T>
            ) : null}
            {r.stato === 'in_attesa' ? (
              <Row>
                <Button style={{ flex: 1 }} title="Evadi" onPress={() => evadi(r)} disabled={insufficiente} />
                <Button
                  style={{ flex: 1 }}
                  title="Rifiuta"
                  variant="danger"
                  onPress={() =>
                    avviso('Rifiutare la richiesta?', undefined, [
                      { text: 'Annulla', style: 'cancel' },
                      { text: 'Rifiuta', style: 'destructive', onPress: () => esegui((db) => rifiutaRichiesta(db, r.id)) },
                    ])
                  }
                />
              </Row>
            ) : null}
          </Card>
        );
      }}
    />
  );
}
