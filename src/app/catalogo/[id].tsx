import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { GadgetFoto } from '@/components/gadget-foto';
import { Badge, Button, Card, Field, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { createRichiesta, getArticoloCatalogo } from '@/data/api';
import { useAzione } from '@/hooks/use-azione';
import { useQuery } from '@/hooks/use-query';
import { useTheme } from '@/hooks/use-theme';
import { formatMoney } from '@/lib/format';
import { useData } from '@/providers/data-provider';
import { avviso } from '@/lib/dialog';

export default function ProdottoCatalogo() {
  const c = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { valuta } = useData();
  const { esegui, inCorso } = useAzione();
  const { data: g, loading } = useQuery((db) => getArticoloCatalogo(db, Number(id)), [id]);

  const [quantita, setQuantita] = useState('1');
  const [nome, setNome] = useState('');
  const [contatto, setContatto] = useState('');
  const [note, setNote] = useState('');

  if (loading && !g) return <Loading />;
  if (!g) return <T style={{ padding: Spacing.three }}>Articolo non disponibile.</T>;

  const qN = Number(quantita || 0);
  const disponibile = g.stato !== 'esaurito';

  async function invia() {
    const ok = await esegui(async (db) => {
      await createRichiesta(db, { gadget_id: g!.id, quantita: qN, nome, contatto, note });
      return true;
    });
    if (ok) {
      avviso('Richiesta inviata', 'La RMI ti contatterà per la consegna e il pagamento.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: g.nome }} />
      <Screen>
        <Card style={{ gap: Spacing.two }}>
          {g.foto ? (
            <View style={{ width: '100%', maxWidth: 360, alignSelf: 'center' }}>
              <GadgetFoto foto={g.foto} nome={g.nome} />
            </View>
          ) : null}
          <T variant="title">{g.nome}</T>
          {g.categoria ? <T secondary>{g.categoria}</T> : null}
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="title" color={c.accent}>
              {formatMoney(g.prezzo_vendita, valuta)}
            </T>
            <Badge
              label={!disponibile ? 'Esaurito' : g.stato === 'ultimi' ? 'Ultimi pezzi' : 'Disponibile'}
              tone={!disponibile ? 'neutral' : g.stato === 'ultimi' ? 'warning' : 'success'}
            />
          </Row>
          {g.descrizione ? <T variant="callout">{g.descrizione}</T> : null}
        </Card>

        {disponibile ? (
          <>
            <SectionTitle>Richiedi</SectionTitle>
            <Field
              label="Quantità"
              value={quantita}
              onChangeText={(t) => setQuantita(t.replace(/\D/g, ''))}
              keyboardType="number-pad"
            />
            <Field label="Nome e cognome / grado *" value={nome} onChangeText={setNome} autoCapitalize="words" />
            <Field
              label="Recapito *"
              value={contatto}
              onChangeText={setContatto}
              placeholder="Email, telefono o ufficio"
              autoCapitalize="none"
            />
            <Field label="Note" value={note} onChangeText={setNote} multiline placeholder="Taglia, consegna…" />
            {qN > 0 ? (
              <T variant="callout" secondary style={{ marginBottom: Spacing.three }}>
                Totale indicativo: {formatMoney(qN * g.prezzo_vendita, valuta)}
              </T>
            ) : null}
            <Button
              title="Invia richiesta"
              onPress={invia}
              loading={inCorso}
              disabled={qN <= 0 || !nome.trim() || !contatto.trim()}
            />
          </>
        ) : (
          <T secondary style={{ marginTop: Spacing.three }}>
            Questo gadget è momentaneamente esaurito.
          </T>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
