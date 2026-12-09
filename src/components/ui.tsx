import { Host, Picker } from '@expo/ui';
import DateTimePicker from '@expo/ui/community/datetime-picker';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { MaxContentWidth, Radius, Spacing, Type } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { formatDate, fromIsoDate, toIsoDate } from '@/lib/format';

import { WebDateInput } from './web-date-input';

/* ---------------- Layout ---------------- */

export function Screen({
  children,
  scroll = true,
  style,
}: {
  children: ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  if (!scroll) {
    return <View style={[{ flex: 1, backgroundColor: c.background }, style]}>{children}</View>;
  }
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.background }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.screenContent, style]}>
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }, style]}>{children}</View>
  );
}

export function Row({
  children,
  style,
  gap = Spacing.two,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  gap?: number;
}) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

/* ---------------- Testo ---------------- */

type Variant = keyof typeof Type;

export function T({
  children,
  variant = 'body',
  color,
  secondary,
  style,
  numberOfLines,
  selectable,
  onPress,
}: {
  children: ReactNode;
  onPress?: () => void;
  variant?: Variant;
  color?: string;
  secondary?: boolean;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  selectable?: boolean;
}) {
  const c = useTheme();
  return (
    <Text
      onPress={onPress}
      suppressHighlighting
      selectable={selectable}
      numberOfLines={numberOfLines}
      style={[Type[variant], { color: color ?? (secondary ? c.textSecondary : c.text) }, style]}>
      {children}
    </Text>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: Spacing.three, marginBottom: Spacing.one }}>
      <T variant="caption" secondary style={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>
        {children}
      </T>
      {action}
    </Row>
  );
}

/* ---------------- Icone ---------------- */

export function Icon({
  ios,
  android,
  size = 20,
  color,
}: {
  ios: Extract<SymbolViewProps['name'], string>;
  android: NonNullable<Exclude<SymbolViewProps['name'], string>['android']>;
  size?: number;
  color?: string;
}) {
  const c = useTheme();
  return (
    <SymbolView
      name={{ ios, android, web: android }}
      size={size}
      tintColor={color ?? c.text}
      fallback={<View style={{ width: size, height: size }} />}
    />
  );
}

/* ---------------- Bottoni ---------------- */

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  style,
  icon,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  icon?: ReactNode;
}) {
  const c = useTheme();
  const bg =
    variant === 'primary'
      ? c.accent
      : variant === 'danger'
        ? c.dangerBg
        : variant === 'secondary'
          ? c.backgroundElement
          : 'transparent';
  const fg = variant === 'primary' ? c.accentText : variant === 'danger' ? c.danger : c.accent;
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off }}
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: off ? 0.5 : pressed ? 0.75 : 1 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Row gap={Spacing.two} style={{ justifyContent: 'center' }}>
          {icon}
          <Text style={[Type.headline, { color: fg }]}>{title}</Text>
        </Row>
      )}
    </Pressable>
  );
}

export function HeaderButton({ title, onPress }: { title: string; onPress: () => void }) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      style={Platform.OS === 'web' ? { paddingHorizontal: Spacing.three } : undefined}>
      <Text style={[Type.headline, { color: c.accent }]}>{title}</Text>
    </Pressable>
  );
}

/* ---------------- Campi ---------------- */

export function Field({
  label,
  hint,
  error,
  style,
  ...props
}: TextInputProps & { label: string; hint?: string; error?: string | null }) {
  const c = useTheme();
  return (
    <View style={{ gap: Spacing.one, marginBottom: Spacing.three }}>
      <T variant="caption" secondary>
        {label}
      </T>
      <TextInput
        placeholderTextColor={c.textSecondary}
        style={[
          styles.input,
          Type.body,
          {
            color: c.text,
            backgroundColor: c.card,
            borderColor: error ? c.danger : c.border,
          },
          props.multiline && { minHeight: 80, textAlignVertical: 'top' },
          style,
        ]}
        {...props}
      />
      {error ? (
        <T variant="caption" color={c.danger}>
          {error}
        </T>
      ) : hint ? (
        <T variant="caption" secondary>
          {hint}
        </T>
      ) : null}
    </View>
  );
}

/** Scelta a "chip": usata per tipi di movimento, filtri e periodi. */
export function Chips<T extends string>({
  options,
  value,
  onChange,
  wrap = true,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  wrap?: boolean;
}) {
  const c = useTheme();
  const content = options.map((o) => {
    const sel = o.value === value;
    return (
      <Pressable
        key={o.value}
        onPress={() => onChange(o.value)}
        accessibilityRole="button"
        accessibilityState={{ selected: sel }}
        style={[
          styles.chip,
          { backgroundColor: sel ? c.accent : c.card, borderColor: sel ? c.accent : c.border },
        ]}>
        <Text style={[Type.caption, { color: sel ? c.accentText : c.text }]}>{o.label}</Text>
      </Pressable>
    );
  });
  if (wrap) return <View style={styles.chipWrap}>{content}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.two }}>
      {content}
    </ScrollView>
  );
}

/** Selettore nativo (SwiftUI / Jetpack Compose) tramite @expo/ui. */
export function SelectField<V extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: V;
  options: { value: V; label: string }[];
  onChange: (v: V) => void;
}) {
  const c = useTheme();
  const scheme = useColorScheme();
  return (
    <View style={{ gap: Spacing.one, marginBottom: Spacing.three }}>
      <T variant="caption" secondary>
        {label}
      </T>
      <View style={[styles.input, { backgroundColor: c.card, borderColor: c.border, paddingVertical: Spacing.one }]}>
        <Host matchContents={{ vertical: true }} colorScheme={scheme === 'dark' ? 'dark' : 'light'}>
          <Picker<V> selectedValue={value} onValueChange={onChange} accessibilityLabel={label}>
            {options.map((o) => (
              <Picker.Item key={String(o.value)} label={o.label} value={o.value} />
            ))}
          </Picker>
        </Host>
      </View>
    </View>
  );
}

/** Data: compatto inline su iOS, finestra di dialogo su Android. */
export function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (iso: string) => void;
}) {
  const c = useTheme();
  const scheme = useColorScheme();
  const [aperto, setAperto] = useState(false);
  const date = fromIsoDate(value);

  if (Platform.OS === 'web') {
    return (
      <View style={{ gap: Spacing.one, marginBottom: Spacing.three }}>
        <T variant="caption" secondary>
          {label}
        </T>
        <WebDateInput value={value} onChange={onChange} />
      </View>
    );
  }

  if (Platform.OS === 'ios') {
    return (
      <Row style={{ justifyContent: 'space-between', marginBottom: Spacing.three }}>
        <T variant="caption" secondary>
          {label}
        </T>
        <DateTimePicker
          value={date}
          mode="date"
          display="compact"
          locale="it-IT"
          accentColor={c.accent}
          themeVariant={scheme === 'dark' ? 'dark' : 'light'}
          maximumDate={new Date()}
          onValueChange={(_e, d) => onChange(toIsoDate(d))}
        />
      </Row>
    );
  }

  return (
    <View style={{ gap: Spacing.one, marginBottom: Spacing.three }}>
      <T variant="caption" secondary>
        {label}
      </T>
      <Pressable
        onPress={() => setAperto(true)}
        style={[styles.input, { backgroundColor: c.card, borderColor: c.border, justifyContent: 'center' }]}>
        <T>{formatDate(value)}</T>
      </Pressable>
      {aperto && Platform.OS === 'android' ? (
        <DateTimePicker
          value={date}
          mode="date"
          presentation="dialog"
          maximumDate={new Date()}
          onValueChange={(_e, d) => {
            setAperto(false);
            onChange(toIsoDate(d));
          }}
          onDismiss={() => setAperto(false)}
        />
      ) : null}
    </View>
  );
}

/** Casella di ricerca: su iOS/Android si usa la barra nativa nell'intestazione, quindi qui solo su web. */
export function WebSearch({ value, onChange, placeholder }: { value: string; onChange: (t: string) => void; placeholder: string }) {
  const c = useTheme();
  if (Platform.OS !== 'web') return null;
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={c.textSecondary}
      style={[styles.input, Type.body, { color: c.text, backgroundColor: c.card, borderColor: c.border, marginBottom: Spacing.two }]}
    />
  );
}

/* ---------------- Indicatori ---------------- */

export function StatTile({
  label,
  value,
  sub,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'neutral' | 'positive' | 'negative' | 'accent';
}) {
  const c = useTheme();
  const color =
    tone === 'positive' ? c.success : tone === 'negative' ? c.danger : tone === 'accent' ? c.accent : c.text;
  return (
    <Card style={{ flexGrow: 1, flexBasis: '45%', gap: Spacing.one }}>
      <T variant="caption" secondary numberOfLines={1}>
        {label}
      </T>
      <T variant="title" color={color} numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </T>
      {sub ? (
        <T variant="caption" secondary numberOfLines={2}>
          {sub}
        </T>
      ) : null}
    </Card>
  );
}

export function Badge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
}) {
  const c = useTheme();
  const map = {
    neutral: [c.backgroundElement, c.textSecondary],
    success: [c.successBg, c.success],
    warning: [c.warningBg, c.warning],
    danger: [c.dangerBg, c.danger],
    info: [c.infoBg, c.info],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[Type.micro, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: Spacing.five, gap: Spacing.two }}>
      <T variant="headline">{title}</T>
      {text ? (
        <T secondary style={{ textAlign: 'center' }}>
          {text}
        </T>
      ) : null}
      {action}
    </View>
  );
}

export function Divider() {
  const c = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border }} />;
}

export function Loading() {
  return (
    <View style={{ padding: Spacing.five, alignItems: 'center' }}>
      <ActivityIndicator />
    </View>
  );
}

const styles = StyleSheet.create({
  screenContent: {
    padding: Spacing.three,
    paddingBottom: Spacing.six,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.three,
    borderCurve: 'continuous',
  },
  button: {
    minHeight: 48,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
  },
  input: {
    minHeight: 46,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderCurve: 'continuous',
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  badge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    alignSelf: 'flex-start',
  },
});
