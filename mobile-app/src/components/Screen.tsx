import type { ReactNode } from 'react';
import { Platform, RefreshControl, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../theme';
import AppHeader from './AppHeader';

/**
 * Khung màn hình: nền `background`, Safe Area, cuộn, kéo để làm mới, tránh bàn phím.
 * `header`: màn hình tab hiển thị AppHeader (stack screens dùng header gốc của navigator).
 * `topInset`: màn hình ẩn header gốc (vd phiên luyện tập) cần chừa vùng tai thỏ/status bar.
 */
export default function Screen({
  children, header = false, topInset = false, scroll = true, refreshing, onRefresh, contentStyle, scrollEnabled = true, footer,
}: {
  children: ReactNode; header?: boolean; topInset?: boolean; scroll?: boolean; refreshing?: boolean; onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>; scrollEnabled?: boolean; footer?: ReactNode;
}) {
  const content: StyleProp<ViewStyle> = [{ padding: 16, gap: 16, paddingBottom: 40 }, contentStyle];
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {header ? <AppHeader /> : null}
      <SafeAreaView style={{ flex: 1 }} edges={header ? [] : topInset ? ['top', 'bottom'] : ['bottom']}>
        {scroll ? (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={content}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            automaticallyAdjustKeyboardInsets
            scrollEnabled={scrollEnabled}
            refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} /> : undefined}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[{ flex: 1 }, content]}>{children}</View>
        )}
        {footer}
      </SafeAreaView>
    </View>
  );
}
