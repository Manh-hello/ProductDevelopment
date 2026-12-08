import { View } from 'react-native';
import { achievementsApi } from '../api';
import Icon from '../components/Icon';
import PageState from '../components/PageState';
import Screen from '../components/Screen';
import { Card, Eyebrow, ProgressBar, Row, T } from '../components/ui';
import { useAuth } from '../lib/auth';
import useApi from '../lib/useApi';
import { colors } from '../theme';

const GROUPS: Record<string, string> = { vocabulary: 'Từ vựng', streak: 'Chuỗi ngày học', practice: 'Luyện tập', skills: 'Kỹ năng' };

export default function AchievementsScreen() {
  const state = useApi(() => achievementsApi.list());
  const { summary } = useAuth();
  return (
    <Screen refreshing={state.refreshing} onRefresh={state.reload}>
      <PageState state={state}>
        {(list) => {
          const unlocked = list.filter((a) => a.unlocked).length;
          return (
            <>
              <View style={{ gap: 6 }}>
                <Eyebrow>Hồ sơ vinh danh</Eyebrow>
                <T v="headline-lg">Thành Tích</T>
                <T color="on-surface-variant">Đã mở khoá {unlocked}/{list.length} thành tích{summary ? ` • Lv.${summary.level} ${summary.levelTitle} • ${summary.xp.toLocaleString('vi-VN')} XP` : ''}.</T>
                <ProgressBar pct={list.length ? (unlocked / list.length) * 100 : 0} color="secondary" />
              </View>
              {Object.entries(GROUPS).map(([group, title]) => {
                const items = list.filter((a) => a.group === group);
                if (items.length === 0) return null;
                return (
                  <View key={group} style={{ gap: 8 }}>
                    <T v="headline-md">{title}</T>
                    {items.map((a) => {
                      const pct = Math.round((a.progress.current / Math.max(a.progress.target, 1)) * 100);
                      return (
                        <Card key={a.id} padding={14} style={{ gap: 6, opacity: a.unlocked ? 1 : 0.85 }}>
                          <Row gap={10} style={{ alignItems: 'flex-start' }}>
                            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: a.unlocked ? colors['tertiary-fixed'] : colors['surface-container'], alignItems: 'center', justifyContent: 'center' }}>
                              <Icon name={a.unlocked ? (a.icon ?? 'emoji_events') : 'lock'} size={22} color={a.unlocked ? 'tertiary' : 'outline'} />
                            </View>
                            <View style={{ flex: 1 }}>
                              <T v="title-sm">{a.name}</T>
                              {a.description ? <T v="body-sm" color="on-surface-variant">{a.description}</T> : null}
                            </View>
                          </Row>
                          <ProgressBar pct={a.unlocked ? 100 : pct} color={a.unlocked ? 'secondary' : 'primary'} height={6} />
                          <Row style={{ justifyContent: 'space-between' }}>
                            <T v="label-md" color="on-surface-variant">{a.unlocked && a.earnedAt ? `Mở khoá ${new Date(a.earnedAt).toLocaleDateString('vi-VN')}` : `${a.progress.current}/${a.progress.target}`}</T>
                            <T v="label-md" color="tertiary">+{a.xpReward} XP</T>
                          </Row>
                        </Card>
                      );
                    })}
                  </View>
                );
              })}
            </>
          );
        }}
      </PageState>
    </Screen>
  );
}
