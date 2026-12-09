import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, Icon, T } from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';

export default function Benvenuto() {
  const c = useTheme();
  const { isAdmin } = useAuth();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}>
      <View style={styles.container}>
        <View style={{ alignItems: 'center', gap: Spacing.three }}>
          <View style={[styles.logo, { backgroundColor: c.accent }]}>
            <Icon ios="shippingbox.fill" android="inventory_2" size={44} color={c.accentText} />
          </View>
          <T variant="largeTitle" style={{ textAlign: 'center' }}>
            Gadget RMI
          </T>
          <T secondary style={{ textAlign: 'center' }}>
            Rappresentanza Militare Italiana · Eglin AFB{'\n'}Magazzino gadget e catalogo
          </T>
        </View>

        <View style={{ gap: Spacing.three, width: '100%' }}>
          <Card style={{ gap: Spacing.two }}>
            <T variant="headline">Catalogo</T>
            <T secondary variant="callout">
              Sfoglia i gadget disponibili e invia una richiesta di acquisto.
            </T>
            <Button title="Apri il catalogo" variant="secondary" onPress={() => router.push('/catalogo')} />
          </Card>

          <Card style={{ gap: Spacing.two }}>
            <T variant="headline">Gestione magazzino</T>
            <T secondary variant="callout">
              Area riservata agli amministratori: scorte, movimenti, guadagni e avvisi.
            </T>
            <Button
              title={isAdmin ? 'Vai al pannello' : 'Accedi come amministratore'}
              onPress={() => router.push(isAdmin ? '/dashboard' : '/login')}
            />
          </Card>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: Spacing.four,
    justifyContent: 'space-around',
    alignItems: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  logo: {
    width: 88,
    height: 88,
    borderRadius: Radius.lg * 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
  },
});
