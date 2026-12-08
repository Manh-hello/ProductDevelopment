/** Primitive UI dùng chung, dịch từ các lớp Tailwind của website sang StyleSheet. */
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { colors, radius, shadow, type, type ColorName, type TypeName } from '../theme';
import Icon from './Icon';

/** Text theo preset chữ của website. */
export function T({
  v = 'body-md', color = 'on-surface', style, children, ...rest
}: TextProps & { v?: TypeName; color?: ColorName; style?: StyleProp<TextStyle>; children?: ReactNode }) {
  return <Text {...rest} style={[type[v], { color: colors[color] }, style]}>{children}</Text>;
}

/** Chữ Hán: Noto Serif như website (`font-display-character`). */
export function Han({ size = 28, color = 'on-surface', style, children }: { size?: number; color?: ColorName; style?: StyleProp<TextStyle>; children: ReactNode }) {
  return <Text style={[type.han, { fontSize: size, lineHeight: Math.round(size * 1.25), color: colors[color] }, style]}>{children}</Text>;
}

export const isHan = (s: string) => /[\u3400-\u9fff]/.test(s);

export function Card({ children, style, padding = 16, onPress, tone = 'surface-container-lowest' }: {
  children: ReactNode; style?: StyleProp<ViewStyle>; padding?: number; onPress?: () => void; tone?: ColorName;
}) {
  const base: StyleProp<ViewStyle> = [styles.card, shadow.card, { padding, backgroundColor: colors[tone] }, style];
  if (onPress) return <Pressable onPress={onPress} style={({ pressed }) => [base, pressed && { opacity: 0.85 }]}>{children}</Pressable>;
  return <View style={base}>{children}</View>;
}

type ButtonVariant = 'primary' | 'tonal' | 'ghost' | 'danger' | 'error-soft';
const BUTTON: Record<ButtonVariant, { bg: ColorName | null; fg: ColorName }> = {
  primary: { bg: 'primary-container', fg: 'on-primary' },
  tonal: { bg: 'surface-container', fg: 'on-surface' },
  ghost: { bg: null, fg: 'primary' },
  danger: { bg: 'error', fg: 'on-error' },
  'error-soft': { bg: 'error-container', fg: 'on-error-container' },
};

export function Button({
  label, onPress, variant = 'primary', icon, iconRight, loading, disabled, full, small, style, bg, fg,
}: {
  label?: string; onPress?: () => void; variant?: ButtonVariant; icon?: string; iconRight?: string; loading?: boolean; disabled?: boolean;
  full?: boolean; small?: boolean; style?: StyleProp<ViewStyle>; bg?: ColorName; fg?: ColorName;
}) {
  const spec = BUTTON[variant];
  const background = bg ?? spec.bg;
  const text = fg ?? spec.fg;
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        full && { alignSelf: 'stretch' },
        background ? { backgroundColor: colors[background] } : null,
        variant === 'primary' && !small && shadow.button,
        off && { opacity: 0.5 },
        pressed && { opacity: 0.85 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={colors[text]} /> : icon ? <Icon name={icon} size={small ? 16 : 20} color={text} /> : null}
      {label ? <T v={small ? 'label-md' : 'title-sm'} color={text} style={{ fontFamily: type['title-sm'].fontFamily }}>{label}</T> : null}
      {iconRight && !loading ? <Icon name={iconRight} size={small ? 16 : 20} color={text} /> : null}
    </Pressable>
  );
}

export function IconButton({ icon, onPress, label, size = 36, bg = 'surface-container', fg = 'on-surface-variant', iconSize = 18, disabled }: {
  icon: string; onPress?: () => void; label: string; size?: number; bg?: ColorName; fg?: ColorName; iconSize?: number; disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} hitSlop={6}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: radius.lg, backgroundColor: colors[bg], alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : pressed ? 0.75 : 1 }]}
    >
      <Icon name={icon} size={iconSize} color={fg} />
    </Pressable>
  );
}

export function Chip({ label, icon, bg = 'surface-container', fg = 'on-surface-variant', style, small }: {
  label: string; icon?: string; bg?: ColorName; fg?: ColorName; style?: StyleProp<ViewStyle>; small?: boolean;
}) {
  return (
    <View style={[styles.chip, small && { paddingVertical: 2, paddingHorizontal: 8 }, { backgroundColor: colors[bg] }, style]}>
      {icon ? <Icon name={icon} size={small ? 12 : 14} color={fg} /> : null}
      <T v={small ? 'label-sm' : 'label-md'} color={fg} style={small ? undefined : { fontFamily: type['label-md'].fontFamily }}>{label}</T>
    </View>
  );
}

export function ProgressBar({ pct, color = 'primary', height = 8, track = 'surface-container' }: { pct: number; color?: ColorName; height?: number; track?: ColorName }) {
  const w = Math.max(0, Math.min(100, pct));
  return (
    <View style={{ height, borderRadius: radius.full, backgroundColor: colors[track], overflow: 'hidden' }}>
      <View style={{ width: `${w}%`, height: '100%', backgroundColor: colors[color], borderRadius: radius.full }} />
    </View>
  );
}

/** Nhãn nhỏ viết hoa phía trên tiêu đề (vd "Kho từ chung"). */
export function Eyebrow({ children, color = 'primary' }: { children: string; color?: ColorName }) {
  return <T v="label-sm" color={color} style={{ textTransform: 'uppercase' }}>{children}</T>;
}

export function Field({
  label, hint, error, style, inputStyle, ...input
}: TextInputProps & { label?: string; hint?: string; error?: string | null; style?: StyleProp<ViewStyle>; inputStyle?: StyleProp<TextStyle> }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={[{ gap: 6 }, style]}>
      {label ? <T v="label-md" style={{ fontFamily: type['label-md'].fontFamily }}>{label}</T> : null}
      <TextInput
        placeholderTextColor={colors['on-surface-variant'] + '99'}
        {...input}
        onFocus={(e) => { setFocus(true); input.onFocus?.(e); }}
        onBlur={(e) => { setFocus(false); input.onBlur?.(e); }}
        style={[styles.input, focus && styles.inputFocus, input.multiline && { minHeight: 72, textAlignVertical: 'top' }, inputStyle]}
      />
      {hint && !error ? <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none', letterSpacing: 0, fontFamily: type['body-sm'].fontFamily }}>{hint}</T> : null}
      {error ? <T v="body-sm" color="error">{error}</T> : null}
    </View>
  );
}

/** Dải tab dạng pill cuộn ngang (tab lọc kho từ, tab thông báo, chọn khoảng thời gian...). */
export function PillTabs<K extends string | number>({ items, value, onChange }: {
  items: { key: K; label: string; badge?: number | string; icon?: string }[]; value: K; onChange: (k: K) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
      {items.map((it) => {
        const on = it.key === value;
        return (
          <Pressable
            key={String(it.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(it.key)}
            style={[styles.pill, { backgroundColor: on ? colors['primary-container'] : colors['surface-container-lowest'] }, on ? shadow.button : shadow.card]}
          >
            {it.icon ? <Icon name={it.icon} size={16} color={on ? 'on-primary' : 'on-surface-variant'} /> : null}
            <T v="label-md" color={on ? 'on-primary' : 'on-surface-variant'} style={{ fontFamily: type['label-md'].fontFamily }}>{it.label}</T>
            {it.badge !== undefined ? (
              <View style={[styles.pillBadge, { backgroundColor: on ? 'rgba(255,255,255,0.25)' : colors['surface-container'] }]}>
                <T v="label-sm" color={on ? 'on-primary' : 'on-surface-variant'}>{String(it.badge)}</T>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Row({ children, style, gap = 8, wrap }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number; wrap?: boolean }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: { borderRadius: radius['2xl'] },
  button: {
    minHeight: 44, paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.lg,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  buttonSmall: { minHeight: 36, paddingHorizontal: 12, paddingVertical: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.full, alignSelf: 'flex-start' },
  input: {
    backgroundColor: colors['surface-container-low'], color: colors['on-surface'], borderRadius: radius.xl,
    paddingHorizontal: 16, paddingVertical: 12, fontFamily: type['body-md'].fontFamily, fontSize: 15, borderWidth: 2, borderColor: 'transparent',
  },
  inputFocus: { borderColor: colors['primary-fixed-dim'] },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, minHeight: 38, borderRadius: radius.full },
  pillBadge: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.full },
});
