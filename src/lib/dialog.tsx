/**
 * Finestre di avviso/conferma che funzionano ovunque:
 * su iOS/Android usa Alert nativo, su web (dove alert/confirm non sono disponibili)
 * mostra un dialogo disegnato dall'app.
 */
import { useEffect, useState } from 'react';
import { Alert, Modal, Platform, Pressable, Text, View } from 'react-native';

import { Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface PulsanteDialogo {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

interface Dialogo {
  titolo: string;
  messaggio?: string;
  pulsanti: PulsanteDialogo[];
}

let mostra: ((d: Dialogo) => void) | null = null;
const coda: Dialogo[] = [];

export function avviso(titolo: string, messaggio?: string, pulsanti?: PulsanteDialogo[]) {
  const btn = pulsanti?.length ? pulsanti : [{ text: 'OK' }];
  if (Platform.OS !== 'web') {
    Alert.alert(titolo, messaggio, btn);
    return;
  }
  const d = { titolo, messaggio, pulsanti: btn };
  if (mostra) mostra(d);
  else coda.push(d);
}

/** Da montare una volta nel layout radice (serve solo su web). */
export function DialogHost() {
  const c = useTheme();
  const [attuale, setAttuale] = useState<Dialogo | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    mostra = (d) => setAttuale(d);
    const prima = coda.shift();
    if (prima) setAttuale(prima);
    return () => {
      mostra = null;
    };
  }, []);

  if (Platform.OS !== 'web' || !attuale) return null;

  const chiudi = (b: PulsanteDialogo) => {
    setAttuale(null);
    // lascia chiudere il dialogo prima di eseguire l'azione (che può aprirne un altro)
    setTimeout(() => b.onPress?.(), 0);
  };

  return (
    <Modal transparent visible animationType="fade" onRequestClose={() => setAttuale(null)}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.45)',
          alignItems: 'center',
          justifyContent: 'center',
          padding: Spacing.four,
        }}>
        <View
          style={{
            width: '100%',
            maxWidth: 380,
            backgroundColor: c.card,
            borderRadius: Radius.lg,
            padding: Spacing.four,
            gap: Spacing.two,
          }}>
          <Text style={[Type.headline, { color: c.text }]}>{attuale.titolo}</Text>
          {attuale.messaggio ? (
            <Text style={[Type.callout, { color: c.textSecondary }]}>{attuale.messaggio}</Text>
          ) : null}
          <View style={{ gap: Spacing.two, marginTop: Spacing.two }}>
            {attuale.pulsanti.map((b, i) => (
              <Pressable
                key={i}
                accessibilityRole="button"
                onPress={() => chiudi(b)}
                style={({ pressed }) => ({
                  minHeight: 44,
                  borderRadius: Radius.md,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor:
                    b.style === 'cancel' ? c.backgroundElement : b.style === 'destructive' ? c.dangerBg : c.accent,
                  opacity: pressed ? 0.75 : 1,
                })}>
                <Text
                  style={[
                    Type.headline,
                    {
                      color: b.style === 'cancel' ? c.text : b.style === 'destructive' ? c.danger : c.accentText,
                    },
                  ]}>
                  {b.text}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}
