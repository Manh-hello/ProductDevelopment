import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { notificationsApi } from '../api';
import { errorMessage } from '../api/client';
import type { AppNotification } from '../api/types';
import Icon from '../components/Icon';
import PageState, { EmptyState } from '../components/PageState';
import Screen from '../components/Screen';
import { Button, IconButton, PillTabs, T } from '../components/ui';
import { useAuth } from '../lib/auth';
import { PRACTICE_CONFIGS, type PracticeKind } from '../lib/practiceConfigs';
import useApi from '../lib/useApi';
import type { RootStackParamList } from '../navigation/types';
import { colors, radius } from '../theme';

const TABS = [
  { key: '', label: 'Tất cả' }, { key: 'srs', label: 'Nhắc ôn SRS' }, { key: 'achievement', label: 'Thành tích' }, { key: 'system', label: 'Hệ thống' },
];
const ICON: Record<AppNotification['category'], string> = { srs: 'schedule', achievement: 'emoji_events', ai: 'psychology', system: 'campaign' };

function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'Vừa xong';
  if (m < 60) return `${m} phút trước`;
  if (m < 1440) return `${Math.floor(m / 60)} giờ trước`;
  return `${Math.floor(m / 1440)} ngày trước`;
}

export default function NotificationsScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { refreshSummary } = useAuth();
  const [tab, setTab] = useState('');
  const state = useApi(() => notificationsApi.list({ category: tab || undefined }), [tab]);

  /** `link` của thông báo là route website (vd `/review`, `/achievements`) ⇒ mở màn hình tương ứng. */
  const openLink = (link: string) => {
    const path = link.split('?')[0].replace(/\/$/, '');
    if (path === '/review') return nav.navigate('Practice', { kind: 'review' });
    if (path === '/achievements') return nav.navigate('Achievements');
    if (path === '/statistics') return nav.navigate('Statistics');
    if (path === '/vocabulary') return nav.navigate('Main', { screen: 'Vocabulary' });
    if (path === '/library') return nav.navigate('Library');
    if (path === '/dashboard') return nav.navigate('Main', { screen: 'Dashboard' });
    const kind = path.replace(/^\/practice\//, '');
    if (kind in PRACTICE_CONFIGS) return nav.navigate('Practice', { kind: kind as PracticeKind });
  };

  const guard = async (fn: () => Promise<unknown>) => {
    try { await fn(); } catch (e) { Alert.alert('Không thực hiện được', errorMessage(e)); }
  };
  const open = (n: AppNotification) => guard(async () => {
    if (!n.isRead) { await notificationsApi.markRead(n.id); void refreshSummary(); }
    if (n.link) openLink(n.link);
    state.reload();
  });
  const readAll = () => guard(async () => { await notificationsApi.markAllRead(tab || undefined); state.reload(); void refreshSummary(); });
  const remove = (id: string) => guard(async () => { await notificationsApi.remove(id); state.reload(); void refreshSummary(); });

  const tabs = TABS.map((t) => {
    const c = state.data ? (t.key ? state.data.counts[t.key] : state.data.counts.all) : 0;
    return { ...t, badge: c ? c : undefined };
  });

  return (
    <Screen refreshing={state.refreshing} onRefresh={state.reload}>
      <View><T v="headline-lg">Thông Báo</T><T color="on-surface-variant">Nhắc ôn tập, thành tích và tổng kết phiên học.</T></View>
      <Button small variant="tonal" icon="done_all" label="Đánh dấu tất cả đã đọc" onPress={() => void readAll()} style={{ alignSelf: 'flex-start' }} />
      <PillTabs items={tabs} value={tab} onChange={setTab} />
      <PageState state={state}>
        {(d) => d.items.length === 0 ? (
          <EmptyState icon="notifications_off" title="Chưa có thông báo nào" hint="Thông báo sẽ xuất hiện khi có từ đến hạn ôn, thành tích mới hoặc khi bạn hoàn thành phiên học." />
        ) : (
          <View style={{ gap: 8 }}>
            {d.items.map((n) => (
              <View key={n.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: radius.xl, backgroundColor: n.isRead ? colors['surface-container-lowest'] : colors['primary-fixed'] }}>
                <Icon name={ICON[n.category]} size={22} color="primary" />
                <Pressable style={{ flex: 1 }} accessibilityRole="button" onPress={() => void open(n)}>
                  <T v="title-sm" numberOfLines={2}>{n.title}</T>
                  {n.body ? <T v="body-sm" color="on-surface-variant">{n.body}</T> : null}
                  <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none' }}>{ago(n.createdAt)}</T>
                </Pressable>
                <IconButton icon="close" label="Xóa thông báo" size={32} onPress={() => void remove(n.id)} />
              </View>
            ))}
          </View>
        )}
      </PageState>
    </Screen>
  );
}
