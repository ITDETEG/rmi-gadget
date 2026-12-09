import { Pressable, View } from 'react-native';

import { GadgetFoto } from '@/components/gadget-foto';
import { Badge, Row, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { TIPI_MOVIMENTO } from '@/data/api';
import { useTheme } from '@/hooks/use-theme';
import { formatDate, formatInt, formatMoney, type Valuta } from '@/lib/format';
import type { GadgetConScorta, MovimentoEsteso, TipoMovimento } from '@/lib/types';

export function statoScorta(g: Pick<GadgetConScorta, 'giacenza' | 'soglia_minima'>) {
  if (g.giacenza <= 0) return { label: 'Esaurito', tone: 'danger' as const };
  if (g.giacenza <= g.soglia_minima) return { label: 'Scorta bassa', tone: 'warning' as const };
  return { label: 'Disponibile', tone: 'success' as const };
}

export function GadgetRow({
  g,
  valuta,
  onPress,
}: {
  g: GadgetConScorta;
  valuta: Valuta;
  onPress: () => void;
}) {
  const c = useTheme();
  const stato = statoScorta(g);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        backgroundColor: pressed ? c.backgroundSelected : c.card,
        borderRadius: Radius.lg,
        borderCurve: 'continuous',
        padding: Spacing.three,
        borderWidth: 0.5,
        borderColor: c.border,
      })}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }} gap={Spacing.three}>
        <GadgetFoto foto={g.foto} nome={g.nome} size={56} radius={Radius.sm} />
        <View style={{ flex: 1, gap: Spacing.one }}>
          <T variant="headline" numberOfLines={1}>
            {g.nome}
          </T>
          <T variant="caption" secondary numberOfLines={1}>
            {[g.categoria, g.codice].filter(Boolean).join(' · ') || 'Senza categoria'}
          </T>
          <Row gap={Spacing.two} style={{ marginTop: Spacing.one, flexWrap: 'wrap' }}>
            <Badge label={stato.label} tone={stato.tone} />
            {g.in_prestito > 0 ? <Badge label={`${g.in_prestito} in prestito`} tone="info" /> : null}
            {g.archiviato ? <Badge label="Archiviato" /> : null}
          </Row>
        </View>
        <View style={{ alignItems: 'flex-end', gap: Spacing.one }}>
          <T
            variant="title"
            color={stato.tone === 'success' ? c.text : stato.tone === 'warning' ? c.warning : c.danger}
            style={{ fontVariant: ['tabular-nums'] }}>
            {formatInt(g.giacenza)}
          </T>
          <T variant="caption" secondary>
            {formatMoney(g.prezzo_vendita, valuta)}
          </T>
        </View>
      </Row>
    </Pressable>
  );
}

export function toneTipo(t: TipoMovimento): 'success' | 'info' | 'warning' | 'neutral' | 'danger' {
  switch (t) {
    case 'carico':
    case 'reso':
      return 'success';
    case 'vendita':
      return 'info';
    case 'prestito':
      return 'warning';
    case 'omaggio':
      return 'neutral';
    default:
      return 'danger';
  }
}

export function MovimentoRow({
  m,
  valuta,
  mostraGadget = true,
  onPress,
}: {
  m: MovimentoEsteso;
  valuta: Valuta;
  mostraGadget?: boolean;
  onPress?: () => void;
}) {
  const c = useTheme();
  const info = TIPI_MOVIMENTO[m.tipo];
  const dettaglio =
    m.tipo === 'vendita'
      ? `${formatMoney(m.quantita * m.prezzo_unitario, valuta)} (${formatMoney(m.prezzo_unitario, valuta)} cad.)`
      : m.tipo === 'carico'
        ? `Costo ${formatMoney(m.quantita * m.costo_unitario, valuta)}`
        : m.note;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => ({
        paddingVertical: Spacing.two,
        paddingHorizontal: Spacing.three,
        backgroundColor: pressed ? c.backgroundSelected : 'transparent',
      })}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Row gap={Spacing.two}>
            <Badge label={info.breve} tone={toneTipo(m.tipo)} />
            <T variant="caption" secondary>
              {formatDate(m.data)}
            </T>
          </Row>
          {mostraGadget ? (
            <T variant="headline" numberOfLines={1}>
              {m.gadget_nome}
            </T>
          ) : null}
          {m.destinatario ? (
            <T variant="callout" numberOfLines={1}>
              {m.tipo === 'carico' ? 'Fornitore: ' : m.tipo === 'reso' ? 'Da: ' : 'A: '}
              {m.destinatario}
            </T>
          ) : null}
          {dettaglio ? (
            <T variant="caption" secondary numberOfLines={2}>
              {dettaglio}
            </T>
          ) : null}
        </View>
        <T
          variant="headline"
          color={m.delta > 0 ? c.success : c.danger}
          style={{ fontVariant: ['tabular-nums'] }}>
          {m.delta > 0 ? '+' : ''}
          {m.delta}
        </T>
      </Row>
    </Pressable>
  );
}
