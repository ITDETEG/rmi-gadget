import { useState } from 'react';
import { View } from 'react-native';

import { Card, Chips, Divider, EmptyState, Row, Screen, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { riepilogoDestinatari } from '@/data/api';
import { useQuery } from '@/hooks/use-query';
import { formatMoney, today } from '@/lib/format';
import { useData } from '@/providers/data-provider';

export default function Destinatari() {
  const { valuta } = useData();
  const [anno, setAnno] = useState<'anno' | 'tutto'>('anno');
  const periodo = anno === 'anno' ? { da: `${today().slice(0, 4)}-01-01`, a: today() } : {};
  const { data } = useQuery((db) => riepilogoDestinatari(db, periodo), [anno]);

  return (
    <Screen>
      <Chips
        value={anno}
        onChange={setAnno}
        options={[
          { value: 'anno', label: `Anno ${today().slice(0, 4)}` },
          { value: 'tutto', label: 'Da sempre' },
        ]}
      />
      <T variant="caption" secondary style={{ marginVertical: Spacing.three }}>
        Chi ha ricevuto gadget: pezzi acquistati, prestati e regalati.
      </T>
      {data && data.length > 0 ? (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {data.map((d, i) => (
            <View key={d.destinatario}>
              {i > 0 ? <Divider /> : null}
              <View style={{ padding: Spacing.three, gap: 2 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T variant="headline" style={{ flex: 1 }} numberOfLines={1}>
                    {d.destinatario}
                  </T>
                  {d.importo > 0 ? <T variant="headline">{formatMoney(d.importo, valuta)}</T> : null}
                </Row>
                <T variant="caption" secondary>
                  {[
                    d.venduti && `${d.venduti} acquistati`,
                    d.prestati && `${d.prestati} prestati`,
                    d.omaggi && `${d.omaggi} in omaggio`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </T>
              </View>
            </View>
          ))}
        </Card>
      ) : (
        <EmptyState title="Nessun destinatario nel periodo" />
      )}
    </Screen>
  );
}
