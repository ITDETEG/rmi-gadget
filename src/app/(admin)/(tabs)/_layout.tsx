import { Tabs } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { Platform } from 'react-native';

import { Icon } from '@/components/ui';

import { contaRichiesteInAttesa, listScorteBasse } from '@/data/api';
import { useAvvisiRichieste } from '@/hooks/use-avvisi-richieste';
import { useQuery } from '@/hooks/use-query';
import { useTheme } from '@/hooks/use-theme';

export default function AdminTabs() {
  const c = useTheme();
  useAvvisiRichieste();
  const { data: scorteBasse } = useQuery((db) => listScorteBasse(db));
  const { data: richieste } = useQuery((db) => contaRichiesteInAttesa(db));
  const nBasse = scorteBasse?.length ?? 0;
  const nRichieste = richieste ?? 0;

  // Su web le schede native non esistono: si usa la barra di Expo Router in JavaScript.
  if (Platform.OS === 'web') {
    const icona = (android: Parameters<typeof Icon>[0]['android']) =>
      function TabIcon({ color }: { color: unknown }) {
        return <Icon ios="circle" android={android} color={typeof color === "string" ? color : undefined} size={22} />;
      };
    return (
      <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: c.accent }}>
        <Tabs.Screen name="dashboard" options={{ title: 'Riepilogo', tabBarIcon: icona('dashboard') }} />
        <Tabs.Screen
          name="magazzino"
          options={{ title: 'Magazzino', tabBarIcon: icona('inventory_2'), tabBarBadge: nBasse || undefined }}
        />
        <Tabs.Screen name="movimenti" options={{ title: 'Movimenti', tabBarIcon: icona('swap_horiz') }} />
        <Tabs.Screen
          name="richieste"
          options={{ title: 'Richieste', tabBarIcon: icona('inbox'), tabBarBadge: nRichieste || undefined }}
        />
        <Tabs.Screen name="impostazioni" options={{ title: 'Impostazioni', tabBarIcon: icona('settings') }} />
      </Tabs>
    );
  }

  return (
    <NativeTabs tintColor={c.accent}>
      <NativeTabs.Trigger name="dashboard">
        <NativeTabs.Trigger.Icon sf={{ default: 'chart.bar', selected: 'chart.bar.fill' }} md="dashboard" />
        <NativeTabs.Trigger.Label>Riepilogo</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="magazzino">
        <NativeTabs.Trigger.Icon sf={{ default: 'shippingbox', selected: 'shippingbox.fill' }} md="inventory_2" />
        <NativeTabs.Trigger.Label>Magazzino</NativeTabs.Trigger.Label>
        {nBasse > 0 ? <NativeTabs.Trigger.Badge>{String(nBasse)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="movimenti">
        <NativeTabs.Trigger.Icon sf="arrow.left.arrow.right" md="swap_horiz" />
        <NativeTabs.Trigger.Label>Movimenti</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="richieste">
        <NativeTabs.Trigger.Icon sf={{ default: 'tray', selected: 'tray.fill' }} md="inbox" />
        <NativeTabs.Trigger.Label>Richieste</NativeTabs.Trigger.Label>
        {nRichieste > 0 ? <NativeTabs.Trigger.Badge>{String(nRichieste)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="impostazioni">
        <NativeTabs.Trigger.Icon sf="gearshape" md="settings" />
        <NativeTabs.Trigger.Label>Impostazioni</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
