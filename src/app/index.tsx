import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Icon, T } from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { LOGO_PROPORZIONE, LOGO_RMI } from '@/constants/logo';
import { useAuth } from '@/providers/auth-provider';

export default function Benvenuto() {
  const c = useTheme();
  const { isAdmin } = useAuth();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}>
      {/* Accesso amministratore: discreto, in alto a destra */}
      <Pressable
        onPress={() => router.push(isAdmin ? '/dashboard' : '/login')}
        accessibilityRole="button"
        accessibilityLabel={isAdmin ? 'Apri il pannello amministratore' : 'Area riservata'}
        hitSlop={12}
        style={({ pressed }) => [styles.lucchetto, { opacity: pressed ? 0.5 : 0.7 }]}>
        <Icon
          ios={isAdmin ? 'lock.open.fill' : 'lock.fill'}
          android={isAdmin ? 'lock_open' : 'lock'}
          size={22}
          color={c.textSecondary}
        />
      </Pressable>

      <View style={styles.container}>
        <View style={{ alignItems: 'center', gap: Spacing.three }}>
          {LOGO_RMI ? (
            <Image
              source={LOGO_RMI}
              style={{ height: 190, width: 190 * LOGO_PROPORZIONE }}
              contentFit="contain"
              accessibilityLabel="Logo della Rappresentanza Militare Italiana"
            />
          ) : (
            <View style={[styles.logo, styles.logoSegnaposto, { backgroundColor: c.accent }]}>
              <Icon ios="shippingbox.fill" android="inventory_2" size={48} color={c.accentText} />
            </View>
          )}
          <T variant="largeTitle" style={{ textAlign: 'center' }}>
            Gadget RMI
          </T>
          <T secondary style={{ textAlign: 'center' }}>
            Rappresentanza Militare Italiana · Eglin AFB
          </T>
        </View>

        <View style={{ gap: Spacing.three, width: '100%', maxWidth: 420 }}>
          <T secondary variant="callout" style={{ textAlign: 'center' }}>
            Sfoglia i gadget disponibili e invia una richiesta di acquisto.
          </T>
          <Button title="Apri il catalogo" onPress={() => router.push('/catalogo')} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  lucchetto: {
    position: 'absolute',
    top: Spacing.three,
    right: Spacing.three,
    zIndex: 10,
    padding: Spacing.two,
  },
  container: {
    flex: 1,
    padding: Spacing.four,
    justifyContent: 'space-evenly',
    alignItems: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  logo: {
    width: 140,
    height: 140,
  },
  logoSegnaposto: {
    borderRadius: Radius.lg * 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
  },
});
