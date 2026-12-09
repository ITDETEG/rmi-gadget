import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { MovimentoRow, statoScorta } from '@/components/rows';
import { Badge, Button, Card, Chips, Divider, Icon, Row, Screen, SectionTitle, StatTile, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getStatistiche, listMovimenti, listScorteBasse } from '@/data/api';
import { useQuery } from '@/hooks/use-query';
import { useTheme } from '@/hooks/use-theme';
import { formatInt, formatMoney, today } from '@/lib/format';
import type { Periodo } from '@/lib/types';
import { useData } from '@/providers/data-provider';

type ChiavePeriodo = 'mese' | 'anno' | 'tutto';

function periodoDa(k: ChiavePeriodo): Periodo {
  const oggi = today();
  if (k === 'mese') return { da: `${oggi.slice(0, 7)}-01`, a: oggi };
  if (k === 'anno') return { da: `${oggi.slice(0, 4)}-01-01`, a: oggi };
  return {};
}

export default function Dashboard() {
  const c = useTheme();
  const { valuta } = useData();
  const [chiave, setChiave] = useState<ChiavePeriodo>('anno');
  const periodo = useMemo(() => periodoDa(chiave), [chiave]);

  const { data: s } = useQuery((db) => getStatistiche(db, periodo), [periodo]);
  const { data: basse } = useQuery((db) => listScorteBasse(db));
  const { data: recenti } = useQuery((db) => listMovimenti(db, { limite: 5 }));
  const m = (n: number) => formatMoney(n, valuta);

  return (
    <Screen>
      <Chips
        value={chiave}
        onChange={setChiave}
        options={[
          { value: 'mese', label: 'Questo mese' },
          { value: 'anno', label: `Anno ${today().slice(0, 4)}` },
          { value: 'tutto', label: 'Da sempre' },
        ]}
      />

      {basse && basse.length > 0 ? (
        <Card style={{ marginTop: Spacing.three, backgroundColor: c.warningBg, borderColor: c.warning, gap: Spacing.two }}>
          <Row>
            <Icon ios="exclamationmark.triangle.fill" android="warning" color={c.warning} />
            <T variant="headline" color={c.warning}>
              {basse.length === 1 ? '1 gadget in esaurimento' : `${basse.length} gadget in esaurimento`}
            </T>
          </Row>
          {basse.slice(0, 5).map((g) => (
            <Row key={g.id} style={{ justifyContent: 'space-between' }}>
              <T numberOfLines={1} style={{ flex: 1 }}>
                {g.nome}
              </T>
              <Row gap={Spacing.two}>
                <T variant="caption" secondary>
                  {g.giacenza} / min {g.soglia_minima}
                </T>
                <Badge label={statoScorta(g).label} tone={statoScorta(g).tone} />
              </Row>
            </Row>
          ))}
          <Button
            title="Registra un rifornimento"
            variant="secondary"
            onPress={() => router.push({ pathname: '/movimento-form', params: { tipo: 'carico', gadgetId: String(basse[0].id) } })}
          />
        </Card>
      ) : null}

      <SectionTitle>Guadagni</SectionTitle>
      {s ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two }}>
          <StatTile label="Ricavi vendite" value={m(s.ricavi)} sub={`${formatInt(s.pezziVenduti)} pezzi venduti`} tone="accent" />
          <StatTile
            label="Utile netto"
            value={m(s.utileNetto)}
            sub="Ricavi − tutte le spese di realizzazione ed extra"
            tone={s.utileNetto >= 0 ? 'positive' : 'negative'}
          />
          <StatTile
            label="Margine sul venduto"
            value={m(s.margineVendite)}
            sub={`Ricavi − costo dei pezzi venduti (${m(s.costoVenduto)})`}
            tone={s.margineVendite >= 0 ? 'positive' : 'negative'}
          />
          <StatTile
            label="Spese totali"
            value={m(s.speseTotali)}
            sub={`Realizzazione ${m(s.speseRealizzazione)} · extra ${m(s.speseExtra)}`}
          />
        </View>
      ) : null}

      <SectionTitle>Magazzino oggi</SectionTitle>
      {s ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two }}>
          <StatTile label="Pezzi disponibili" value={formatInt(s.pezziInMagazzino)} sub={`Valore al costo ${m(s.valoreMagazzinoCosto)}`} />
          <StatTile label="Valore di vendita" value={m(s.valoreMagazzinoPrezzo)} sub="Se si vendesse tutto a listino" />
          <StatTile label="In prestito" value={formatInt(s.pezziPrestatiAperti)} sub="Da restituire" />
          <StatTile label="Omaggi" value={formatInt(s.pezziOmaggio)} sub={`Costo ${m(s.costoOmaggi)} nel periodo`} />
        </View>
      ) : null}

      <SectionTitle>Azioni rapide</SectionTitle>
      <View style={{ gap: Spacing.two }}>
        <Button title="Nuovo movimento" onPress={() => router.push('/movimento-form')} />
        <Row>
          <Button style={{ flex: 1 }} variant="secondary" title="Spese extra" onPress={() => router.push('/spese')} />
          <Button style={{ flex: 1 }} variant="secondary" title="Destinatari" onPress={() => router.push('/destinatari')} />
        </Row>
      </View>

      <SectionTitle action={<T variant="caption" color={c.accent} onPress={() => router.navigate('/movimenti')}>Vedi tutti</T>}>
        Ultimi movimenti
      </SectionTitle>
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {recenti?.length ? (
          recenti.map((mv, i) => (
            <View key={mv.id}>
              {i > 0 ? <Divider /> : null}
              <MovimentoRow m={mv} valuta={valuta} onPress={() => router.push(`/gadget/${mv.gadget_id}`)} />
            </View>
          ))
        ) : (
          <T secondary style={{ padding: Spacing.three }}>
            Nessun movimento registrato.
          </T>
        )}
      </Card>
    </Screen>
  );
}
