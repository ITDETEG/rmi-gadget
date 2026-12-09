import { Stack } from 'expo-router';

export default function AdminLayout() {
  return (
    <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="gadget/[id]" options={{ title: '' }} />
      <Stack.Screen name="gadget-form" options={{ presentation: 'modal', title: 'Gadget' }} />
      <Stack.Screen name="movimento-form" options={{ presentation: 'modal', title: 'Nuovo movimento' }} />
      <Stack.Screen name="spese" options={{ title: 'Spese extra' }} />
      <Stack.Screen name="spesa-form" options={{ presentation: 'modal', title: 'Nuova spesa' }} />
      <Stack.Screen name="destinatari" options={{ title: 'Destinatari' }} />
    </Stack>
  );
}
