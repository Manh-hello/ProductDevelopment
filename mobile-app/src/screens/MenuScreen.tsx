import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Pressable, View } from 'react-native';
import Icon from '../components/Icon';
import Screen from '../components/Screen';
import { Card, ProgressBar, Row, T } from '../components/ui';
import { useAuth } from '../lib/auth';
import type { RootStackParamList } from '../navigation/types';
import { colors, radius } from '../theme';

type Nav = NativeStackNavigationProp<RootStackParamList>;

/** Các mục Sidebar của website không nằm trên thanh tab (tên + icon giữ nguyên). */
export default function MenuScreen() {
  const nav = useNavigation<Nav>();
  const { summary, user } = useAuth();
  const total = Math.max(summary?.totalWords ?? 0, 1);
  const pct = (n: number | undefined) => Math.round(((n ?? 0) / total) * 100);
  const items: { label: string; icon: string; go: () => void }[] = [
    { label: 'Thư Viện Từ Vựng HSK', icon: 'library_books', go: () => nav.navigate('Library') },
    { label: 'Luyện Phát Âm', icon: 'record_voice_over', go: () => nav.navigate('Practice', { kind: 'speaking' }) },
    { label: 'Thống Kê & Tiến Độ', icon: 'insights', go: () => nav.navigate('Statistics') },
    { label: 'Thành Tích & Huân Chương', icon: 'emoji_events', go: () => nav.navigate('Achievements') },
    { label: 'Thông Báo', icon: 'notifications', go: () => nav.navigate('Notifications') },
    { label: 'Cài Đặt', icon: 'tune', go: () => nav.navigate('Settings') },
  ];
  return (
    <Screen header>
      <Row gap={12}>
        <View style={{ width: 40, height: 40, borderRadius: radius.lg, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <T v="headline-md" color="on-primary" style={{ fontFamily: 'NotoSerif_700Bold' }}>字</T>
        </View>
        <View>
          <T v="headline-md" style={{ lineHeight: 22 }}>汉字通</T>
          <T v="label-sm" color="primary" style={{ textTransform: 'uppercase' }}>HanziSRS{user ? ` • ${user.displayName}` : ''}</T>
        </View>
      </Row>
      <View style={{ gap: 4 }}>
        {items.map((it) => (
          <Pressable
            key={it.label} accessibilityRole="button" onPress={it.go}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 14, borderRadius: radius.lg, backgroundColor: pressed ? colors['surface-container'] : 'transparent' })}
          >
            <Icon name={it.icon} size={20} color="on-surface-variant" />
            <T v="title-sm" color="on-surface-variant" style={{ flex: 1 }}>{it.label}</T>
            <Icon name="chevron_right" size={20} color="outline" />
          </Pressable>
        ))}
      </View>
      <Card tone="surface-container" padding={16} style={{ gap: 8 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'uppercase' }}>Độ thuần thục SRS</T>
          <T v="label-sm" color="secondary">{pct(summary?.masteredWords)}%</T>
        </Row>
        <ProgressBar pct={pct(summary?.masteredWords)} color="primary" track="surface-container-highest" />
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none' }}>{summary?.totalWords ?? 0} từ trong kho</T>
          <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none' }}>{summary?.masteredWords ?? 0} Từ Đã Nhớ</T>
        </Row>
      </Card>
    </Screen>
  );
}
