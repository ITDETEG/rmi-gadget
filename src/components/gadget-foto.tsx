import { Image } from 'expo-image';
import { View } from 'react-native';

import { T } from '@/components/ui';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Foto del gadget, oppure l'iniziale del nome se la foto non c'è. */
export function GadgetFoto({
  foto,
  nome,
  size,
  radius = Radius.md,
}: {
  foto: string;
  nome: string;
  /** lato in px; se assente occupa tutta la larghezza disponibile (quadrato) */
  size?: number;
  radius?: number;
}) {
  const c = useTheme();
  const box = size ? { width: size, height: size } : { width: '100%' as const, aspectRatio: 1 };
  if (foto) {
    return (
      <Image
        source={{ uri: foto }}
        style={[box, { borderRadius: radius, backgroundColor: '#FFFFFF' }]}
        contentFit="contain"
        accessibilityLabel={`Foto di ${nome}`}
        transition={150}
      />
    );
  }
  return (
    <View
      style={[box, { borderRadius: radius, backgroundColor: c.backgroundElement, alignItems: 'center', justifyContent: 'center' }]}>
      <T variant={size && size < 60 ? 'headline' : 'title'} color={c.accent}>
        {nome.slice(0, 1).toUpperCase()}
      </T>
    </View>
  );
}
