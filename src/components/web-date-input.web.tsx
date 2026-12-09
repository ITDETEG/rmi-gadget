import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { today } from '@/lib/format';

/** Campo data del browser (<input type="date">), usato solo nell'anteprima web. */
export function WebDateInput({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
  const c = useTheme();
  return (
    <input
      type="date"
      value={value}
      max={today()}
      onChange={(e) => e.target.value && onChange(e.target.value)}
      style={{
        minHeight: 46,
        borderRadius: Radius.md,
        border: `1px solid ${c.border}`,
        padding: `0 ${Spacing.three}px`,
        fontSize: 16,
        color: c.text,
        backgroundColor: c.card,
        fontFamily: 'inherit',
      }}
    />
  );
}
