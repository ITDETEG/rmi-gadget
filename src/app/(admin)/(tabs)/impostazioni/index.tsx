import { Host, Switch } from '@expo/ui';
import { useState } from 'react';
import { Platform, Share, TextInput, View } from 'react-native';

import { Button, Card, Chips, Divider, Field, Row, Screen, SectionTitle, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { aggiungiAdmin, esportaMovimentiCsv, listAdmin, rimuoviAdmin } from '@/data/api';
import { supabase } from '@/data/supabase';
import { useAzione } from '@/hooks/use-azione';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useQuery } from '@/hooks/use-query';
import { useTheme } from '@/hooks/use-theme';
import { avviso } from '@/lib/dialog';
import type { Valuta } from '@/lib/format';
import { formatDate, today } from '@/lib/format';
import { richiediPermessoNotifiche } from '@/lib/notifications';
import { useAuth, validaPassword } from '@/providers/auth-provider';
import { useData } from '@/providers/data-provider';

/** Scarica un file di testo nel browser; restituisce false se il browser non lo consente. */
function scaricaWeb(nome: string, testo: string): boolean {
  try {
    // ﻿: Excel riconosce così gli accenti (UTF-8)
    const blob = new Blob(['﻿' + testo], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  } catch {
    return false;
  }
}

export default function Impostazioni() {
  const c = useTheme();
  const scheme = useColorScheme();
  const { email, logout } = useAuth();
  const { valuta, setValuta, notificheAttive, setNotificheAttive } = useData();
  const { esegui, inCorso } = useAzione();
  const { data: admin } = useQuery((db) => listAdmin(db));
  const [csvTesto, setCsvTesto] = useState<string | null>(null);
  const [copiato, setCopiato] = useState(false);
  const [nuovaEmail, setNuovaEmail] = useState('');
  const [pwNuova, setPwNuova] = useState('');
  const [pwConferma, setPwConferma] = useState('');

  async function esporta(anno: boolean) {
    const periodo = anno ? { da: `${today().slice(0, 4)}-01-01`, a: today() } : {};
    const csv = await esegui((db) => esportaMovimentiCsv(db, periodo));
    if (csv === undefined) return;
    const nome = `movimenti-gadget-rmi-${anno ? today().slice(0, 4) : 'completo'}.csv`;
    if (Platform.OS === 'web') {
      if (!scaricaWeb(nome, csv)) {
        setCopiato(false);
        setCsvTesto(csv);
      }
      return;
    }
    await Share.share({ title: 'Movimenti gadget RMI', message: csv });
  }

  return (
    <Screen>
      <Card style={{ gap: Spacing.one }}>
        <T variant="caption" secondary>
          Collegato come
        </T>
        <T variant="headline">{email}</T>
        <Button
          title="Esci"
          variant="danger"
          style={{ marginTop: Spacing.two }}
          onPress={() =>
            avviso('Uscire dall’area amministratore?', undefined, [
              { text: 'Annulla', style: 'cancel' },
              { text: 'Esci', style: 'destructive', onPress: () => void logout() },
            ])
          }
        />
      </Card>

      <SectionTitle>Preferenze</SectionTitle>
      <Card style={{ gap: Spacing.three }}>
        <View style={{ gap: Spacing.two }}>
          <T variant="headline">Valuta</T>
          <Chips<Valuta>
            value={valuta}
            onChange={(v) => void esegui(() => setValuta(v))}
            options={[
              { value: 'USD', label: 'Dollaro (USD)' },
              { value: 'EUR', label: 'Euro (EUR)' },
            ]}
          />
        </View>
        <Divider />
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="headline">Notifiche</T>
            <T variant="caption" secondary>
              Scorte in esaurimento e nuove richieste dal catalogo, mentre l’app è aperta.
            </T>
          </View>
          <Host matchContents colorScheme={scheme === 'dark' ? 'dark' : 'light'}>
            <Switch
              value={notificheAttive}
              onValueChange={async (v) => {
                if (v && !(await richiediPermessoNotifiche())) {
                  avviso(
                    'Notifiche non consentite',
                    'Abilita le notifiche per questa app nelle impostazioni del telefono o del browser. Gli avvisi dentro l’app funzionano comunque.',
                  );
                }
                await esegui(() => setNotificheAttive(v));
              }}
            />
          </Host>
        </Row>
      </Card>

      <SectionTitle>Esportazione</SectionTitle>
      <Card style={{ gap: Spacing.two }}>
        <T variant="caption" secondary>
          File CSV (separatore “;”, apribile in Excel) con tutti i movimenti: utile per la relazione annuale.
        </T>
        <Row>
          <Button style={{ flex: 1 }} variant="secondary" title={`Anno ${today().slice(0, 4)}`} onPress={() => esporta(true)} />
          <Button style={{ flex: 1 }} variant="secondary" title="Tutto" onPress={() => esporta(false)} />
        </Row>
        {csvTesto !== null ? (
          <View style={{ gap: Spacing.two }}>
            <TextInput
              value={csvTesto}
              editable={false}
              multiline
              style={{ height: 160, color: c.text, borderColor: c.border, borderWidth: 1, borderRadius: 8, padding: 8, fontSize: 12 }}
            />
            <Button
              title={copiato ? 'Copiato negli appunti' : 'Copia il CSV'}
              variant="secondary"
              onPress={async () => {
                try {
                  await navigator.clipboard.writeText(csvTesto);
                  setCopiato(true);
                } catch {
                  avviso('Copia non riuscita', 'Seleziona il testo e copialo a mano.');
                }
              }}
            />
          </View>
        ) : null}
      </Card>

      <SectionTitle>Amministratori</SectionTitle>
      <Card style={{ gap: Spacing.two }}>
        {admin?.map((a) => (
          <Row key={a.email} style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T variant="headline" numberOfLines={1}>
                {a.email}
              </T>
              <T variant="caption" secondary>
                Abilitato dal {formatDate(a.creato_il.slice(0, 10))}
              </T>
            </View>
            {a.email !== email?.toLowerCase() ? (
              <T
                variant="callout"
                color={c.danger}
                onPress={() =>
                  avviso(`Rimuovere ${a.email}?`, 'Non potrà più accedere all’area amministratore.', [
                    { text: 'Annulla', style: 'cancel' },
                    { text: 'Rimuovi', style: 'destructive', onPress: () => void esegui((db) => rimuoviAdmin(db, a.email)) },
                  ])
                }>
                Rimuovi
              </T>
            ) : (
              <T variant="caption" secondary>
                tu
              </T>
            )}
          </Row>
        ))}
        <Divider />
        <T variant="headline">Abilita un amministratore</T>
        <Field
          label="Email"
          value={nuovaEmail}
          onChangeText={setNuovaEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          hint="Poi quella persona apre l’app, sceglie “Primo accesso” e crea la sua password."
        />
        <Button
          title="Abilita"
          variant="secondary"
          loading={inCorso}
          disabled={!nuovaEmail.trim()}
          onPress={async () => {
            const ok = await esegui(async (db) => {
              await aggiungiAdmin(db, nuovaEmail);
              return true;
            });
            if (ok) {
              avviso('Amministratore abilitato', `${nuovaEmail.trim()} può ora creare la sua password da “Primo accesso”.`);
              setNuovaEmail('');
            }
          }}
        />
      </Card>

      <SectionTitle>Cambia la tua password</SectionTitle>
      <Card>
        <Field label="Nuova password" value={pwNuova} onChangeText={setPwNuova} secureTextEntry textContentType="newPassword" hint="Almeno 8 caratteri, con lettere e numeri." />
        <Field label="Conferma" value={pwConferma} onChangeText={setPwConferma} secureTextEntry textContentType="newPassword" />
        <Button
          title="Aggiorna password"
          variant="secondary"
          loading={inCorso}
          disabled={!pwNuova || !pwConferma}
          onPress={async () => {
            if (pwNuova !== pwConferma) return avviso('Attenzione', 'Le due password non coincidono.');
            const err = validaPassword(pwNuova);
            if (err) return avviso('Attenzione', err);
            const ok = await esegui(async () => {
              const { error } = await supabase.auth.updateUser({ password: pwNuova });
              if (error) throw new Error(error.message);
              return true;
            });
            if (ok) {
              setPwNuova('');
              setPwConferma('');
              avviso('Password aggiornata');
            }
          }}
        />
      </Card>

      <T variant="caption" secondary style={{ textAlign: 'center', marginTop: Spacing.four }}>
        Gadget RMI · v2.0 · dati su Supabase
      </T>
    </Screen>
  );
}
