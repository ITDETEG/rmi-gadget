import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import {
  Button,
  Card,
  Chips,
  DateField,
  EmptyState,
  Field,
  HeaderButton,
  Loading,
  Row,
  Screen,
  SelectField,
  T,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { addMovimento, listDestinatariRecenti, listGadget, listPrestitiAperti, TIPI_MOVIMENTO } from '@/data/api';
import { useAzione } from '@/hooks/use-azione';
import { useQuery } from '@/hooks/use-query';
import { useTheme } from '@/hooks/use-theme';
import { formatDate, formatMoney, numberToInput, parseNumber, today } from '@/lib/format';
import { notificaScortaBassa } from '@/lib/notifications';
import type { TipoMovimento } from '@/lib/types';
import { useData } from '@/providers/data-provider';
import { avviso } from '@/lib/dialog';

const TIPI = Object.keys(TIPI_MOVIMENTO) as TipoMovimento[];

const ETICHETTA_DESTINATARIO: Record<TipoMovimento, string | null> = {
  vendita: 'Acquirente *',
  prestito: 'Prestato a *',
  omaggio: 'Regalato a *',
  carico: 'Fornitore / provenienza',
  reso: null,
  rettifica: null,
};

export default function MovimentoForm() {
  const c = useTheme();
  const params = useLocalSearchParams<{ tipo?: TipoMovimento; gadgetId?: string; prestitoId?: string }>();
  const { valuta, notificheAttive } = useData();
  const { esegui, inCorso } = useAzione();

  const { data: gadgets } = useQuery((db) => listGadget(db));
  const { data: recenti } = useQuery((db) => listDestinatariRecenti(db));

  const [tipo, setTipo] = useState<TipoMovimento>(
    params.tipo && params.tipo in TIPI_MOVIMENTO ? params.tipo : 'vendita',
  );
  const [gadgetId, setGadgetId] = useState<number>(params.gadgetId ? Number(params.gadgetId) : 0);
  const [prestitoId, setPrestitoId] = useState<number>(params.prestitoId ? Number(params.prestitoId) : 0);
  const [quantita, setQuantita] = useState('1');
  const [segno, setSegno] = useState<'-' | '+'>('-');
  const [prezzo, setPrezzo] = useState('');
  const [costo, setCosto] = useState('');
  const [destinatario, setDestinatario] = useState('');
  const [note, setNote] = useState('');
  const [data, setData] = useState(today());

  const { data: prestiti } = useQuery(
    (db) => (tipo === 'reso' && gadgetId ? listPrestitiAperti(db, gadgetId) : Promise.resolve([])),
    [tipo, gadgetId],
  );

  const gadget = useMemo(() => gadgets?.find((g) => g.id === gadgetId), [gadgets, gadgetId]);

  // Seleziona il primo gadget se non indicato.
  useEffect(() => {
    if (!gadgetId && gadgets?.length) setGadgetId(gadgets[0].id);
  }, [gadgets, gadgetId]);

  // Precompila prezzo e costo dal gadget.
  useEffect(() => {
    if (!gadget) return;
    setPrezzo(numberToInput(gadget.prezzo_vendita));
    setCosto(numberToInput(gadget.costo_unitario));
  }, [gadget]);

  // Per il reso: seleziona il prestito e propone la quantità da restituire.
  useEffect(() => {
    if (tipo !== 'reso' || !prestiti) return;
    const p = prestiti.find((x) => x.id === prestitoId) ?? prestiti[0];
    if (p) {
      if (p.id !== prestitoId) setPrestitoId(p.id);
      setQuantita(String(p.da_restituire));
    }
  }, [tipo, prestiti, prestitoId]);

  if (!gadgets) return <Loading />;
  if (gadgets.length === 0)
    return (
      <Screen>
        <EmptyState
          title="Nessun gadget"
          text="Prima aggiungi almeno un gadget al magazzino."
          action={<Button title="Aggiungi gadget" onPress={() => router.replace('/gadget-form')} />}
        />
      </Screen>
    );

  const qN = Number(quantita || 0);
  const prezzoN = prezzo ? parseNumber(prezzo) : 0;
  const costoN = costo ? parseNumber(costo) : 0;
  const etichettaDest = ETICHETTA_DESTINATARIO[tipo];

  async function salva() {
    const esito = await esegui((db) =>
      addMovimento(db, {
          gadget_id: gadgetId,
          tipo,
          quantita: tipo === 'rettifica' ? (segno === '-' ? -qN : qN) : qN,
          prezzo_unitario: tipo === 'vendita' ? prezzoN : undefined,
          costo_unitario: tipo === 'carico' ? costoN : undefined,
          destinatario: tipo === 'reso' ? prestiti?.find((p) => p.id === prestitoId)?.destinatario : destinatario,
          note,
          data,
          prestito_id: tipo === 'reso' ? prestitoId : null,
      }),
    );
    if (!esito) return;
    if (esito.scortaBassa) {
      if (notificheAttive) void notificaScortaBassa(esito.gadget.nome, esito.giacenzaDopo, esito.gadget.soglia_minima);
      avviso(
        esito.giacenzaDopo === 0 ? 'Gadget esaurito' : 'Scorta in esaurimento',
        `${esito.gadget.nome}: restano ${esito.giacenzaDopo} pezzi (soglia minima ${esito.gadget.soglia_minima}).`,
        [{ text: 'OK', onPress: () => router.back() }],
      );
    } else {
      router.back();
    }
  }

  let riepilogo = '';
  if (gadget && qN > 0) {
    if (tipo === 'vendita' && !Number.isNaN(prezzoN))
      riepilogo = `Incasso: ${formatMoney(qN * prezzoN, valuta)} · margine ${formatMoney(qN * (prezzoN - gadget.costo_unitario), valuta)}`;
    else if (tipo === 'carico' && !Number.isNaN(costoN))
      riepilogo = `Spesa di realizzazione: ${formatMoney(qN * costoN, valuta)}`;
    else if (tipo === 'omaggio') riepilogo = `Costo degli omaggi: ${formatMoney(qN * gadget.costo_unitario, valuta)}`;
    const delta = tipo === 'rettifica' ? (segno === '-' ? -qN : qN) : TIPI_MOVIMENTO[tipo].segno * qN;
    riepilogo += `${riepilogo ? '\n' : ''}Giacenza: ${gadget.giacenza} → ${gadget.giacenza + delta}`;
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen
        options={{ headerLeft: () => <HeaderButton title="Annulla" onPress={() => router.back()} /> }}
      />
      <Screen>
        <Chips
          value={tipo}
          onChange={setTipo}
          options={TIPI.map((t) => ({ value: t, label: TIPI_MOVIMENTO[t].breve }))}
        />
        <T variant="caption" secondary style={{ marginTop: Spacing.two, marginBottom: Spacing.three }}>
          {TIPI_MOVIMENTO[tipo].descrizione}
        </T>

        <SelectField
          label="Gadget"
          value={gadgetId}
          onChange={(v) => {
            setGadgetId(v);
            setPrestitoId(0);
          }}
          options={gadgets.map((g) => ({ value: g.id, label: `${g.nome} (${g.giacenza})` }))}
        />

        {tipo === 'reso' ? (
          prestiti && prestiti.length > 0 ? (
            <SelectField
              label="Prestito da chiudere"
              value={prestitoId}
              onChange={setPrestitoId}
              options={prestiti.map((p) => ({
                value: p.id,
                label: `${p.destinatario} · ${formatDate(p.data)} · ${p.da_restituire} pz`,
              }))}
            />
          ) : (
            <Card style={{ marginBottom: Spacing.three }}>
              <T secondary>Nessun prestito aperto per questo gadget.</T>
            </Card>
          )
        ) : null}

        {tipo === 'rettifica' ? (
          <View style={{ marginBottom: Spacing.two }}>
            <Chips
              value={segno}
              onChange={setSegno}
              options={[
                { value: '-', label: 'Pezzi in meno (persi/danneggiati)' },
                { value: '+', label: 'Pezzi in più (ritrovati)' },
              ]}
            />
          </View>
        ) : null}

        <Field
          label="Quantità *"
          value={quantita}
          onChangeText={(t) => setQuantita(t.replace(/\D/g, ''))}
          keyboardType="number-pad"
          hint={gadget ? `Disponibili: ${gadget.giacenza}` : undefined}
        />

        {tipo === 'vendita' ? (
          <Field
            label={`Prezzo unitario (${valuta})`}
            value={prezzo}
            onChangeText={setPrezzo}
            keyboardType="decimal-pad"
            hint="Precompilato dal listino: modificalo per sconti o prezzi speciali."
            error={prezzo && Number.isNaN(prezzoN) ? 'Numero non valido' : null}
          />
        ) : null}
        {tipo === 'carico' ? (
          <Field
            label={`Costo di realizzazione unitario (${valuta})`}
            value={costo}
            onChangeText={setCosto}
            keyboardType="decimal-pad"
            hint="Costo di questo lotto (stampa, materiali). Entra nelle spese."
            error={costo && Number.isNaN(costoN) ? 'Numero non valido' : null}
          />
        ) : null}

        {etichettaDest ? (
          <>
            <Field
              label={etichettaDest}
              value={destinatario}
              onChangeText={setDestinatario}
              placeholder={tipo === 'carico' ? 'Es. tipografia, ditta' : 'Nome, grado, reparto o ente'}
              autoCapitalize="words"
            />
            {recenti && recenti.length > 0 && tipo !== 'carico' ? (
              <View style={{ marginTop: -Spacing.two, marginBottom: Spacing.three }}>
                <Chips
                  wrap={false}
                  value={destinatario}
                  onChange={setDestinatario}
                  options={recenti.map((r) => ({ value: r, label: r }))}
                />
              </View>
            ) : null}
          </>
        ) : null}

        <DateField label="Data" value={data} onChange={setData} />
        <Field label="Note" value={note} onChangeText={setNote} multiline placeholder="Facoltative" />

        {riepilogo ? (
          <Card style={{ marginBottom: Spacing.three, backgroundColor: c.infoBg, borderColor: c.info }}>
            <Row>
              <T variant="callout" color={c.info}>
                {riepilogo}
              </T>
            </Row>
          </Card>
        ) : null}

        <Button
          title={`Registra ${TIPI_MOVIMENTO[tipo].breve.toLowerCase()}`}
          onPress={salva}
          loading={inCorso}
          disabled={!gadgetId || qN <= 0 || (tipo === 'reso' && !prestitoId)}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}
