/** Design tokens trích nguyên văn từ frontend/tailwind.config.js (Stitch UI) — không tự đổi nhận diện. */
import { Platform, type TextStyle, type ViewStyle } from 'react-native';

export const colors = {
  'primary-container': '#be123c',
  'secondary-fixed-dim': '#68dba9',
  'on-background': '#1a1c1b',
  'on-tertiary-container': '#ffd2b1',
  'primary-fixed-dim': '#ffb2b7',
  'tertiary-fixed': '#ffdcc3',
  background: '#faf9f7',
  'on-secondary-fixed-variant': '#005137',
  'secondary-container': '#82f5c1',
  'on-surface': '#1a1c1b',
  'surface-container-highest': '#e3e2e0',
  'on-primary-container': '#ffd0d2',
  'inverse-surface': '#2f3130',
  'on-error': '#ffffff',
  'surface-container-high': '#e9e8e6',
  'surface-container-lowest': '#ffffff',
  'surface-bright': '#faf9f7',
  'tertiary-fixed-dim': '#ffb77d',
  'primary-fixed': '#ffdadb',
  'surface-dim': '#dadad8',
  'outline-variant': '#e3bdbf',
  'on-surface-variant': '#5b4041',
  outline: '#8f6f70',
  'surface-tint': '#bb0f3a',
  'on-primary': '#ffffff',
  surface: '#faf9f7',
  error: '#ba1a1a',
  'on-primary-fixed-variant': '#920029',
  'tertiary-container': '#934e00',
  'on-tertiary': '#ffffff',
  'on-primary-fixed': '#40000d',
  'on-tertiary-fixed-variant': '#6e3900',
  secondary: '#006c4a',
  'secondary-fixed': '#85f8c4',
  'surface-container-low': '#f4f3f1',
  'inverse-on-surface': '#f1f1ef',
  'surface-variant': '#e3e2e0',
  primary: '#95002a',
  'on-secondary': '#ffffff',
  'on-tertiary-fixed': '#2f1500',
  'on-secondary-fixed': '#002114',
  'inverse-primary': '#ffb2b7',
  'on-secondary-container': '#00714e',
  'on-error-container': '#93000a',
  'surface-container': '#efeeec',
  tertiary: '#703a00',
  'error-container': '#ffdad6',
} as const;

export type ColorName = keyof typeof colors;

/** Khoảng cách (spacing) của Tailwind config: space-xs/sm/md/lg/xl, gutter... */
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 40, gutterSm: 16, gutter: 24 } as const;
export const radius = { sm: 4, lg: 8, xl: 12, '2xl': 16, full: 9999 } as const;

/** Tên font được nạp trong App.tsx (cùng họ font với website). */
export const fonts = {
  sans: 'PlusJakartaSans_400Regular',
  sansMedium: 'PlusJakartaSans_500Medium',
  sansSemi: 'PlusJakartaSans_600SemiBold',
  sansBold: 'PlusJakartaSans_700Bold',
  serifSemi: 'NotoSerif_600SemiBold',
  serifBold: 'NotoSerif_700Bold',
} as const;

const em = (size: number, v: number) => Math.round(size * v * 100) / 100;

/** Thang chữ của tailwind `fontSize` (display-character dùng bản mobile 64/76). */
export const type = {
  'headline-lg': { fontFamily: fonts.sansBold, fontSize: 24, lineHeight: 32, letterSpacing: em(24, -0.015) },
  'headline-md': { fontFamily: fonts.sansSemi, fontSize: 20, lineHeight: 28, letterSpacing: em(20, -0.01) },
  'headline-xl': { fontFamily: fonts.serifBold, fontSize: 28, lineHeight: 36, letterSpacing: em(28, -0.01) },
  'display-character': { fontFamily: fonts.serifSemi, fontSize: 64, lineHeight: 76, letterSpacing: 0 },
  'title-sm': { fontFamily: fonts.sansSemi, fontSize: 16, lineHeight: 24, letterSpacing: em(16, -0.005) },
  'body-lg': { fontFamily: fonts.sans, fontSize: 18, lineHeight: 28 },
  'body-md': { fontFamily: fonts.sans, fontSize: 15, lineHeight: 24 },
  'body-sm': { fontFamily: fonts.sans, fontSize: 13, lineHeight: 20, letterSpacing: em(13, 0.01) },
  'label-md': { fontFamily: fonts.sansSemi, fontSize: 13, lineHeight: 18, letterSpacing: em(13, 0.02) },
  'label-sm': { fontFamily: fonts.sansBold, fontSize: 11, lineHeight: 16, letterSpacing: em(11, 0.06) },
  /** Chữ Hán cỡ vừa (website dùng `font-display-character text-[28px]`). */
  han: { fontFamily: fonts.serifSemi, fontSize: 28, lineHeight: 36 },
} satisfies Record<string, TextStyle>;

export type TypeName = keyof typeof type;

/** Bóng nhẹ như `shadow-[0_4px_20px_rgba(15,23,42,0.04)]`; Android dùng elevation. */
export const shadow = {
  card: Platform.select<ViewStyle>({
    ios: { shadowColor: '#0f172a', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
    default: { elevation: 1 },
  }) as ViewStyle,
  button: Platform.select<ViewStyle>({
    ios: { shadowColor: '#be123c', shadowOpacity: 0.3, shadowRadius: 7, shadowOffset: { width: 0, height: 4 } },
    default: { elevation: 3 },
  }) as ViewStyle,
};
