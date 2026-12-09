import { router } from 'expo-router';
import { useState } from 'react';

import { Button, Card, Field, Screen, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { isErroreValidazione } from '@/data/api';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';

/** Si apre dal link "reimposta password" ricevuto via email. */
export default function NuovaPassword() {
  const c = useTheme();
  const { impostaNuovaPassword, email } = useAuth();
  const [password, setPassword] = useState('');
  const [conferma, setConferma] = useState('');
  const [errore, setErrore] = useState<string | null>(null);
  const [attesa, setAttesa] = useState(false);

  if (!email) {
    return (
      <Screen>
        <T secondary>Il link non è più valido. Richiedine uno nuovo da “Password dimenticata”.</T>
      </Screen>
    );
  }

  return (
    <Screen>
      <Card style={{ marginBottom: Spacing.three }}>
        <T>Scegli una nuova password per {email}.</T>
      </Card>
      <Field label="Nuova password" value={password} onChangeText={setPassword} secureTextEntry textContentType="newPassword" hint="Almeno 8 caratteri, con lettere e numeri." />
      <Field label="Conferma password" value={conferma} onChangeText={setConferma} secureTextEntry textContentType="newPassword" />
      {errore ? (
        <T color={c.danger} style={{ marginBottom: Spacing.three }}>
          {errore}
        </T>
      ) : null}
      <Button
        title="Salva password"
        loading={attesa}
        disabled={!password || !conferma}
        onPress={async () => {
          setErrore(null);
          if (password !== conferma) return setErrore('Le due password non coincidono.');
          setAttesa(true);
          try {
            await impostaNuovaPassword(password);
            router.replace('/');
          } catch (e) {
            setErrore(isErroreValidazione(e) ? e.message : 'Si è verificato un errore. Riprova.');
          } finally {
            setAttesa(false);
          }
        }}
      />
    </Screen>
  );
}
