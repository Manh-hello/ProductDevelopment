/** Header của website (`layouts/Header.tsx`) ở cỡ `xs`: chuỗi ngày · XP · từ cần ôn + chuông · thêm từ · avatar. */
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth';
import type { RootStackParamList } from '../navigation/types';
import { colors, radius, type } from '../theme';
import Icon from './Icon';
import { T } from './ui';

export default function AppHeader() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, summary } = useAuth();
  const insets = useSafeAreaInsets();
  const unread = (summary?.unreadNotifications ?? 0) > 0;
  const pill = { height: 34, paddingHorizontal: 10, borderRadius: radius.full, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 5 };
  const num = { fontFamily: type['label-md'].fontFamily };
  return (
    <View
      style={{
        paddingTop: insets.top + 6, paddingBottom: 8, paddingHorizontal: 12, backgroundColor: 'rgba(250,249,247,0.96)',
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
        borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.04)',
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
        <View style={[pill, { backgroundColor: colors['tertiary-fixed'] }]} accessibilityLabel="Chuỗi ngày học">
          <Icon name="local_fire_department" size={18} color="tertiary" />
          <T v="label-md" color="on-tertiary-fixed" style={num}>{summary?.currentStreak ?? user?.currentStreak ?? 0}</T>
        </View>
        <View style={[pill, { backgroundColor: colors['surface-container-high'] }]} accessibilityLabel="Điểm kinh nghiệm">
          <Icon name="bolt" size={18} color="secondary" />
          <T v="label-md" style={num}>{(summary?.xp ?? user?.totalXp ?? 0).toLocaleString('vi-VN')}</T>
        </View>
        <View style={[pill, { backgroundColor: colors['primary-fixed'] }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Thông báo" hitSlop={8} onPress={() => nav.navigate('Notifications')}>
            <Icon name="notifications" size={18} color="primary" />
            {unread ? <View style={{ position: 'absolute', top: -2, right: -2, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.error }} /> : null}
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Từ cần ôn" hitSlop={8} onPress={() => nav.navigate('Practice', { kind: 'review' })}>
            <T v="label-md" color="on-primary-fixed" style={num}>{summary?.dueWords ?? 0}</T>
          </Pressable>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable
          accessibilityRole="button" accessibilityLabel="Thêm từ mới" onPress={() => nav.navigate('VocabularyForm')}
          style={{ height: 34, width: 38, borderRadius: radius.lg, backgroundColor: colors['primary-container'], alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="add_circle" size={20} color="on-primary" />
        </Pressable>
        <Pressable
          accessibilityRole="button" accessibilityLabel="Cài đặt tài khoản" onPress={() => nav.navigate('Settings')}
          style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="person" size={18} color="on-primary" />
        </Pressable>
      </View>
    </View>
  );
}
