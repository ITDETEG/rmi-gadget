import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';

import { Button, DateField, Field, HeaderButton, Screen, SelectField } from '@/components/ui';
import { addSpesa, listGadget } from '@/data/api';
import { useAzione } from '@/hooks/use-azione';
import { useQuery } from '@/hooks/use-query';
import { parseNumber, today } from '@/lib/format';
import { useData } from '@/providers/data-provider';

export default function SpesaForm() {
  const { valuta } = useData();
  const { esegui, inCorso } = useAzione();
  const { data: gadgets } = useQuery((db) => listGadget(db));
  const [descrizione, setDescrizione] = useState('');
  const [importo, setImporto] = useState('');
  const [data, setData] = useState(today());
  const [gadgetId, setGadgetId] = useState(0);
  const importoN = importo ? parseNumber(importo) : NaN;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ headerLeft: () => <HeaderButton title="Annulla" onPress={() => router.back()} /> }} />
      <Screen>
        <Field label="Descrizione *" value={descrizione} onChangeText={setDescrizione} placeholder="Es. Grafica nuova patch" />
        <Field
          label={`Importo (${valuta}) *`}
          value={importo}
          onChangeText={setImporto}
          keyboardType="decimal-pad"
          placeholder="0,00"
          error={importo && Number.isNaN(importoN) ? 'Numero non valido' : null}
        />
        <SelectField
          label="Riferita al gadget (facoltativo)"
          value={gadgetId}
          onChange={setGadgetId}
          options={[{ value: 0, label: 'Generale' }, ...(gadgets ?? []).map((g) => ({ value: g.id, label: g.nome }))]}
        />
        <DateField label="Data" value={data} onChange={setData} />
        <Button
          title="Salva spesa"
          loading={inCorso}
          disabled={!descrizione.trim() || !(importoN > 0)}
          onPress={async () => {
            const ok = await esegui(async (db) => {
              await addSpesa(db, { descrizione, importo: importoN, data, gadget_id: gadgetId || null });
              return true;
            });
            if (ok) router.back();
          }}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}
