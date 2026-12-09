import { Host, Switch } from '@expo/ui';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { FotoEditor } from '@/components/foto-galleria';
import { Button, Card, Chips, DateField, Field, HeaderButton, Row, Screen, SectionTitle, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { createGadget, getGadget, listCategorie, updateGadget } from '@/data/api';
import { useAzione } from '@/hooks/use-azione';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useQuery } from '@/hooks/use-query';
import { avviso } from '@/lib/dialog';
import { MAX_FOTO, scegliFoto } from '@/lib/foto';
import { formatMoney, numberToInput, parseNumber, today } from '@/lib/format';
import { useData } from '@/providers/data-provider';

export default function GadgetForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const modifica = !!id;
  const scheme = useColorScheme();
  const { valuta } = useData();
  const { esegui, inCorso } = useAzione();

  const { data: esistente } = useQuery((db) => (id ? getGadget(db, Number(id)) : Promise.resolve(null)), [id]);
  const { data: categorie } = useQuery((db) => listCategorie(db));

  const [nome, setNome] = useState('');
  const [descrizione, setDescrizione] = useState('');
  const [categoria, setCategoria] = useState('');
  const [codice, setCodice] = useState('');
  const [costo, setCosto] = useState('');
  const [prezzo, setPrezzo] = useState('');
  const [soglia, setSoglia] = useState('5');
  const [catalogo, setCatalogo] = useState(true);
  const [quantita, setQuantita] = useState('');
  const [data, setData] = useState(today());
  const [foto, setFoto] = useState<string[]>([]);
  const [caricaFoto, setCaricaFoto] = useState(false);

  async function prendiFoto(origine: 'galleria' | 'fotocamera') {
    setCaricaFoto(true);
    try {
      const nuove = await scegliFoto(origine, MAX_FOTO - foto.length);
      if (nuove.length) setFoto((prima) => [...prima, ...nuove].slice(0, MAX_FOTO));
    } catch (e) {
      avviso('Foto non caricata', e instanceof Error ? e.message : String(e));
    } finally {
      setCaricaFoto(false);
    }
  }

  useEffect(() => {
    if (!esistente) return;
    setNome(esistente.nome);
    setDescrizione(esistente.descrizione);
    setCategoria(esistente.categoria);
    setCodice(esistente.codice);
    setCosto(numberToInput(esistente.costo_unitario));
    setPrezzo(numberToInput(esistente.prezzo_vendita));
    setSoglia(String(esistente.soglia_minima));
    setCatalogo(!!esistente.visibile_catalogo);
    setFoto([esistente.foto, ...(esistente.foto_extra ?? [])].filter(Boolean));
  }, [esistente]);

  const costoN = costo ? parseNumber(costo) : 0;
  const prezzoN = prezzo ? parseNumber(prezzo) : 0;
  const sogliaN = soglia ? Number(soglia) : 0;
  const quantitaN = quantita ? Number(quantita) : 0;

  async function salva() {
    const input = {
      nome,
      descrizione,
      categoria,
      codice,
      costo_unitario: costoN,
      prezzo_vendita: prezzoN,
      soglia_minima: sogliaN,
      visibile_catalogo: catalogo ? 1 : 0,
      foto: foto[0] ?? '',
      foto_extra: foto.slice(1),
    };
    const ok = await esegui(async (db) => {
      if (modifica) await updateGadget(db, Number(id), input);
      else await createGadget(db, input, quantitaN, data);
      return true;
    });
    if (ok) router.back();
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen
        options={{
          title: modifica ? 'Modifica gadget' : 'Nuovo gadget',
          headerLeft: () => <HeaderButton title="Annulla" onPress={() => router.back()} />,
        }}
      />
      <Screen>
        <Card style={{ marginBottom: Spacing.three, gap: Spacing.two }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="headline">Foto</T>
            <T variant="caption" secondary>
              {foto.length}/{MAX_FOTO}
            </T>
          </Row>
          <FotoEditor foto={foto} onChange={setFoto} nome={nome || 'gadget'} />
          {foto.length < MAX_FOTO ? (
            <Row style={{ flexWrap: 'wrap' }}>
              <Button
                style={{ flexGrow: 1 }}
                title={foto.length ? 'Aggiungi dalla galleria' : 'Scegli dalla galleria'}
                variant="secondary"
                loading={caricaFoto}
                onPress={() => prendiFoto('galleria')}
              />
              {Platform.OS !== 'web' ? (
                <Button style={{ flexGrow: 1 }} title="Scatta una foto" variant="secondary" disabled={caricaFoto} onPress={() => prendiFoto('fotocamera')} />
              ) : null}
            </Row>
          ) : null}
          <T variant="caption" secondary>
            Fino a {MAX_FOTO} foto, anche più di una alla volta. La prima è la copertina che compare nel catalogo e in
            magazzino: tocca una foto per cambiarla, spostarla o rimuoverla. Ogni foto viene ridotta intera, senza
            ritagli, su fondo bianco.
          </T>
        </Card>

        <Field label="Nome *" value={nome} onChangeText={setNome} placeholder="Es. Patch F-35 Lightning II Italia" />
        <Field
          label="Descrizione"
          value={descrizione}
          onChangeText={setDescrizione}
          multiline
          placeholder="Materiale, misure, varianti…"
        />
        <Field label="Categoria" value={categoria} onChangeText={setCategoria} placeholder="Es. Patch, Coin, Abbigliamento" />
        {categorie && categorie.length > 0 ? (
          <View style={{ marginTop: -Spacing.two, marginBottom: Spacing.three }}>
            <Chips
              wrap={false}
              value={categoria}
              onChange={setCategoria}
              options={categorie.map((c) => ({ value: c, label: c }))}
            />
          </View>
        ) : null}
        <Field label="Codice / SKU" value={codice} onChangeText={setCodice} autoCapitalize="characters" />

        <SectionTitle>Prezzi</SectionTitle>
        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Field
              label={`Costo realizzazione (${valuta})`}
              value={costo}
              onChangeText={setCosto}
              keyboardType="decimal-pad"
              placeholder="0,00"
              error={costo && Number.isNaN(costoN) ? 'Numero non valido' : null}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label={`Prezzo vendita (${valuta})`}
              value={prezzo}
              onChangeText={setPrezzo}
              keyboardType="decimal-pad"
              placeholder="0,00"
              error={prezzo && Number.isNaN(prezzoN) ? 'Numero non valido' : null}
            />
          </View>
        </Row>
        {!Number.isNaN(costoN) && !Number.isNaN(prezzoN) && (costoN > 0 || prezzoN > 0) ? (
          <T variant="caption" secondary style={{ marginTop: -Spacing.two, marginBottom: Spacing.three }}>
            Margine per pezzo venduto: {formatMoney(prezzoN - costoN, valuta)}
          </T>
        ) : null}

        <SectionTitle>Scorte</SectionTitle>
        <Field
          label="Soglia minima (avviso scorta in esaurimento)"
          value={soglia}
          onChangeText={(t) => setSoglia(t.replace(/\D/g, ''))}
          keyboardType="number-pad"
          hint="Quando la giacenza scende a questo numero ricevi un avviso."
        />
        {!modifica ? (
          <>
            <Field
              label="Quantità iniziale in magazzino"
              value={quantita}
              onChangeText={(t) => setQuantita(t.replace(/\D/g, ''))}
              keyboardType="number-pad"
              placeholder="0"
              hint="Verrà registrata come primo carico, al costo di realizzazione indicato."
            />
            {quantitaN > 0 ? <DateField label="Data del carico" value={data} onChange={setData} /> : null}
          </>
        ) : (
          <T variant="caption" secondary style={{ marginBottom: Spacing.three }}>
            La giacenza si modifica registrando movimenti (carico, vendita, rettifica…).
          </T>
        )}

        <Card style={{ marginBottom: Spacing.four }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="headline">Visibile nel catalogo</T>
              <T variant="caption" secondary>
                Gli acquirenti possono vederlo e richiederlo.
              </T>
            </View>
            <Host matchContents colorScheme={scheme === 'dark' ? 'dark' : 'light'}>
              <Switch value={catalogo} onValueChange={setCatalogo} />
            </Host>
          </Row>
        </Card>

        <Button title={modifica ? 'Salva modifiche' : 'Crea gadget'} onPress={salva} loading={inCorso} disabled={!nome.trim()} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
