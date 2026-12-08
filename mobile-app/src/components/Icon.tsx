import { MaterialIcons } from '@expo/vector-icons';
import { colors, type ColorName } from '../theme';

/**
 * Website dùng Material Symbols (tên dạng `local_fire_department`). Ở đây dùng cùng tên glyph
 * qua MaterialIcons (tên dạng `local-fire-department`) để giữ nguyên bộ icon.
 */
export type IconName = keyof typeof MaterialIcons.glyphMap;

export default function Icon({ name, size = 20, color = 'on-surface' }: { name: string; size?: number; color?: ColorName | (string & {}) }) {
  const glyph = name.replace(/_/g, '-') as IconName;
  const resolved = glyph in MaterialIcons.glyphMap ? glyph : ('help-outline' as IconName);
  const tint = color in colors ? colors[color as ColorName] : color;
  return <MaterialIcons name={resolved} size={size} color={tint} />;
}
