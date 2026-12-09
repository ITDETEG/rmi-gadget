import { Stack } from 'expo-router';

export default function Layout() {
  return (
    <Stack screenOptions={{ headerLargeTitleEnabled: true, headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="index" options={{ title: 'Impostazioni' }} />
    </Stack>
  );
}
