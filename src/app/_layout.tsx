import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useColorScheme, View } from 'react-native';

import { EmptyState, Loading } from '@/components/ui';
import { configurato } from '@/data/supabase';
import { DialogHost } from '@/lib/dialog';
import { configuraNotifiche } from '@/lib/notifications';
import { AuthProvider, useAuth } from '@/providers/auth-provider';
import { DataProvider } from '@/providers/data-provider';

configuraNotifiche();

function RootStack() {
  const { isAdmin, pronto, recuperoPassword } = useAuth();
  const eraAdmin = useRef(isAdmin);

  // Dopo l'accesso porta l'amministratore al pannello (il login sparisce da solo grazie a Stack.Protected).
  useEffect(() => {
    if (isAdmin && !eraAdmin.current) setTimeout(() => router.replace('/dashboard'), 0);
    eraAdmin.current = isAdmin;
  }, [isAdmin]);

  // Arrivo dal link "reimposta password" ricevuto via email.
  useEffect(() => {
    if (recuperoPassword) setTimeout(() => router.push('/nuova-password'), 0);
  }, [recuperoPassword]);

  if (!pronto) return <Loading />;

  return (
    <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="catalogo/index" options={{ title: 'Catalogo gadget' }} />
      <Stack.Screen name="catalogo/[id]" options={{ title: '' }} />
      <Stack.Screen name="nuova-password" options={{ title: 'Nuova password', presentation: 'modal' }} />

      <Stack.Protected guard={!isAdmin}>
        <Stack.Screen name="login" options={{ title: 'Accesso amministratore', presentation: 'modal' }} />
      </Stack.Protected>

      <Stack.Protected guard={isAdmin}>
        <Stack.Screen name="(admin)" options={{ headerShown: false, gestureEnabled: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();
  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      {configurato ? (
        <AuthProvider>
          {(isAdmin) => (
            <DataProvider admin={isAdmin}>
              <RootStack />
              <DialogHost />
            </DataProvider>
          )}
        </AuthProvider>
      ) : (
        <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
          <EmptyState
            title="Configurazione mancante"
            text="Imposta EXPO_PUBLIC_SUPABASE_URL ed EXPO_PUBLIC_SUPABASE_KEY nel file .env (vedi README)."
          />
        </View>
      )}
    </ThemeProvider>
  );
}
