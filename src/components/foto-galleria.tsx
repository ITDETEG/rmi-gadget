import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { Icon, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { avviso } from '@/lib/dialog';

/** Galleria sfogliabile (scorrimento laterale) con indicatori e frecce. */
export function FotoGalleria({ foto, nome, maxLato = 420 }: { foto: string[]; nome: string; maxLato?: number }) {
  const c = useTheme();
  const [lato, setLato] = useState(0);
  const [indice, setIndice] = useState(0);
  const scroll = useRef<{ scrollTo: (o: { x: number; animated: boolean }) => void } | null>(null);
  const elenco = foto.filter(Boolean);
  if (!elenco.length) return null;

  const vai = (i: number) => {
    const n = Math.max(0, Math.min(elenco.length - 1, i));
    scroll.current?.scrollTo({ x: n * lato, animated: true });
    setIndice(n);
  };

  return (
    <View style={{ width: '100%', maxWidth: maxLato, alignSelf: 'center', gap: Spacing.two }}>
      <View
        onLayout={(e: LayoutChangeEvent) => setLato(e.nativeEvent.layout.width)}
        style={{ width: '100%', aspectRatio: 1, borderRadius: Radius.md, overflow: 'hidden', backgroundColor: '#FFFFFF' }}>
        {lato > 0 ? (
          <ScrollView
            ref={scroll as never}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) =>
              setIndice(Math.round(e.nativeEvent.contentOffset.x / lato))
            }
            onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) =>
              setIndice(Math.round(e.nativeEvent.contentOffset.x / lato))
            }
            scrollEventThrottle={64}>
            {elenco.map((f, i) => (
              <Image
                key={f + i}
                source={{ uri: f }}
                style={{ width: lato, height: lato }}
                contentFit="contain"
                accessibilityLabel={`Foto ${i + 1} di ${elenco.length}: ${nome}`}
                transition={150}
              />
            ))}
          </ScrollView>
        ) : null}
        {elenco.length > 1 ? (
          <>
            {indice > 0 ? <Freccia verso="sx" onPress={() => vai(indice - 1)} /> : null}
            {indice < elenco.length - 1 ? <Freccia verso="dx" onPress={() => vai(indice + 1)} /> : null}
          </>
        ) : null}
      </View>
      {elenco.length > 1 ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          {elenco.map((_, i) => (
            <Pressable
              key={i}
              onPress={() => vai(i)}
              accessibilityLabel={`Mostra la foto ${i + 1}`}
              hitSlop={6}
              style={{
                width: i === indice ? 18 : 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: i === indice ? c.accent : c.border,
              }}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Freccia({ verso, onPress }: { verso: 'sx' | 'dx'; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={verso === 'sx' ? 'Foto precedente' : 'Foto successiva'}
      style={{
        position: 'absolute',
        top: '50%',
        marginTop: -18,
        [verso === 'sx' ? 'left' : 'right']: Spacing.two,
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(0,0,0,0.35)',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Icon
        ios={verso === 'sx' ? 'chevron.left' : 'chevron.right'}
        android={verso === 'sx' ? 'chevron_left' : 'chevron_right'}
        size={20}
        color="#FFFFFF"
      />
    </Pressable>
  );
}

/** Editor delle foto nel modulo del gadget: miniature con copertina, sposta e rimuovi. */
export function FotoEditor({
  foto,
  onChange,
  nome,
}: {
  foto: string[];
  onChange: (f: string[]) => void;
  nome: string;
}) {
  const c = useTheme();
  const opzioni = (i: number) =>
    avviso(i === 0 ? 'Foto di copertina' : `Foto ${i + 1}`, undefined, [
      ...(i > 0
        ? [{ text: 'Usa come copertina', onPress: () => onChange([foto[i], ...foto.filter((_, j) => j !== i)]) }]
        : []),
      ...(i > 0
        ? [{ text: 'Sposta a sinistra', onPress: () => onChange(scambia(foto, i, i - 1)) }]
        : []),
      ...(i < foto.length - 1
        ? [{ text: 'Sposta a destra', onPress: () => onChange(scambia(foto, i, i + 1)) }]
        : []),
      { text: 'Rimuovi', style: 'destructive' as const, onPress: () => onChange(foto.filter((_, j) => j !== i)) },
      { text: 'Annulla', style: 'cancel' as const },
    ]);

  if (!foto.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.two, paddingVertical: Spacing.one }}>
      {foto.map((f, i) => (
        <Pressable
          key={f.slice(-40) + i}
          onPress={() => opzioni(i)}
          accessibilityRole="button"
          accessibilityLabel={`${i === 0 ? 'Copertina' : `Foto ${i + 1}`} di ${nome}: tocca per le opzioni`}
          style={{ width: 88, gap: 4 }}>
          <Image
            source={{ uri: f }}
            style={{
              width: 88,
              height: 88,
              borderRadius: Radius.sm,
              backgroundColor: '#FFFFFF',
              borderWidth: i === 0 ? 2 : 1,
              borderColor: i === 0 ? c.accent : c.border,
            }}
            contentFit="contain"
          />
          <T variant="micro" color={i === 0 ? c.accent : c.textSecondary} style={{ textAlign: 'center' }}>
            {i === 0 ? 'Copertina' : `Foto ${i + 1}`}
          </T>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function scambia(a: string[], i: number, j: number): string[] {
  const b = [...a];
  [b[i], b[j]] = [b[j], b[i]];
  return b;
}
