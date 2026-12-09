import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';

import { Button, Card, Chips, Field, Screen, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { isErroreValidazione } from '@/data/api';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';

type Modo = 'accedi' | 'registrati' | 'recupera';

export default function Login() {
  const c = useTheme();
  const { login, registrati, recuperaPassword, scartoMinuti } = useAuth();
  const [modo, setModo] = useState<Modo>('accedi');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [conferma, setConferma] = useState('');
  const [errore, setErrore] = useState<string | null>(null);
  const [esito, setEsito] = useState<string | null>(null);
  const [attesa, setAttesa] = useState(false);

  async function invia() {
    setErrore(null);
    setEsito(null);
    if (modo === 'registrati' && password !== conferma) {
      setErrore('Le due password non coincidono.');
      return;
    }
    setAttesa(true);
    try {
      if (modo === 'accedi') {
        await login(email, password);
        // La navigazione verso il pannello avviene nel layout radice.
      } else if (modo === 'registrati') {
        await registrati(email, password);
        setEsito(
          `Ti abbiamo inviato un'email a ${email.trim()}. Apri il link per confermare l'indirizzo, poi torna qui e accedi.`,
        );
        setModo('accedi');
        setPassword('');
        setConferma('');
      } else {
        await recuperaPassword(email);
        setEsito(`Se ${email.trim()} ha un account, riceverai un'email con il link per scegliere una nuova password.`);
      }
    } catch (e) {
      setErrore(isErroreValidazione(e) ? e.message : 'Si è verificato un errore. Riprova.');
    } finally {
      setAttesa(false);
    }
  }

  const testi: Record<Modo, { titolo: string; spiega: string; bottone: string }> = {
    accedi: {
      titolo: 'Area riservata',
      spiega: 'Accedi con l’email e la password del tuo account amministratore.',
      bottone: 'Accedi',
    },
    registrati: {
      titolo: 'Primo accesso',
      spiega:
        'Crea la password per la tua email. Funziona solo per gli indirizzi abilitati come amministratori: dopo la registrazione riceverai un’email di conferma.',
      bottone: 'Crea account',
    },
    recupera: {
      titolo: 'Password dimenticata',
      spiega: 'Inserisci la tua email: riceverai un link per sceglierne una nuova.',
      bottone: 'Invia il link',
    },
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Chips<Modo>
          value={modo}
          onChange={(m) => {
            setModo(m);
            setErrore(null);
          }}
          options={[
            { value: 'accedi', label: 'Accedi' },
            { value: 'registrati', label: 'Primo accesso' },
            { value: 'recupera', label: 'Password dimenticata' },
          ]}
        />
        <Card style={{ gap: Spacing.two, marginVertical: Spacing.three }}>
          <T variant="headline">{testi[modo].titolo}</T>
          <T secondary variant="callout">
            {testi[modo].spiega}
          </T>
        </Card>

        {Math.abs(scartoMinuti) >= 2 ? (
          <Card style={{ marginBottom: Spacing.three, backgroundColor: c.warningBg, borderColor: c.warning }}>
            <T variant="callout" color={c.warning}>
              L’orologio di questo dispositivo è {scartoMinuti < 0 ? 'avanti' : 'indietro'} di circa{' '}
              {Math.abs(scartoMinuti) >= 90
                ? `${Math.round(Math.abs(scartoMinuti) / 60)} ore`
                : `${Math.abs(scartoMinuti)} minuti`}
              . L’app lo compensa, ma conviene correggerlo (impostazioni di data e ora: “Imposta automaticamente”).
            </T>
          </Card>
        ) : null}

        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="username"
        />
        {modo !== 'recupera' ? (
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete={modo === 'registrati' ? 'new-password' : 'current-password'}
            textContentType={modo === 'registrati' ? 'newPassword' : 'password'}
            hint={modo === 'registrati' ? 'Almeno 8 caratteri, con lettere e numeri.' : undefined}
            onSubmitEditing={modo === 'accedi' ? invia : undefined}
          />
        ) : null}
        {modo === 'registrati' ? (
          <Field
            label="Conferma password"
            value={conferma}
            onChangeText={setConferma}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            onSubmitEditing={invia}
          />
        ) : null}

        {errore ? (
          <T color={c.danger} style={{ marginBottom: Spacing.three }}>
            {errore}
          </T>
        ) : null}
        {esito ? (
          <Card style={{ marginBottom: Spacing.three, backgroundColor: c.successBg, borderColor: c.success }}>
            <T color={c.success}>{esito}</T>
          </Card>
        ) : null}

        <Button
          title={testi[modo].bottone}
          onPress={invia}
          loading={attesa}
          disabled={!email.trim() || (modo !== 'recupera' && !password)}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}
