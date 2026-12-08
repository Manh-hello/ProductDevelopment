import { useState } from 'react';
import { Alert, Pressable, Share, View } from 'react-native';
import { authApi } from '../api';
import { firstFieldError } from '../api/client';
import Icon from '../components/Icon';
import Screen from '../components/Screen';
import { Button, Card, Field, PillTabs, Row, T } from '../components/ui';
import { useAuth } from '../lib/auth';

const LEVELS = ['hsk1', 'hsk2', 'hsk3', 'hsk4', 'hsk5', 'hsk6'];

export default function SettingsScreen() {
  const { user, setUser, logout, refreshSummary } = useAuth();
  const s = user?.settings ?? {};
  const [name, setName] = useState(user?.displayName ?? '');
  const [goal, setGoal] = useState(String(user?.dailyGoal ?? 20));
  const [sessionSize, setSessionSize] = useState(String(Number(s.sessionSize ?? 20)));
  const [autoplay, setAutoplay] = useState(Boolean(s.autoplayAudio ?? true));
  const [level, setLevel] = useState(String(s.level ?? 'hsk1'));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [delPw, setDelPw] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const wrap = async (key: string, fn: () => Promise<string>) => {
    setMsg(null); setBusy(key);
    try { setMsg({ ok: true, text: await fn() }); } catch (e) { setMsg({ ok: false, text: firstFieldError(e) }); } finally { setBusy(null); }
  };

  const saveProfile = () => {
    const g = Number(goal); const size = Number(sessionSize);
    if (!name.trim()) return setMsg({ ok: false, text: 'Vui lòng nhập tên hiển thị.' });
    if (!(g >= 1 && g <= 200)) return setMsg({ ok: false, text: 'Mục tiêu hằng ngày phải từ 1 đến 200 từ.' });
    if (!(size >= 5 && size <= 50)) return setMsg({ ok: false, text: 'Số câu mỗi phiên phải từ 5 đến 50.' });
    void wrap('profile', async () => {
      const u = await authApi.updateMe({ displayName: name.trim(), dailyGoal: g, settings: { sessionSize: size, autoplayAudio: autoplay, level } });
      setUser(u);
      void refreshSummary();
      return 'Đã lưu cài đặt.';
    });
  };

  const exportData = () => wrap('export', async () => {
    const data = await authApi.exportData();
    await Share.share({ message: JSON.stringify(data, null, 2), title: `hanzi-backup-${new Date().toISOString().slice(0, 10)}.json` });
    return 'Đã xuất bản sao lưu dữ liệu.';
  });

  const confirmDelete = () =>
    Alert.alert('Xóa tài khoản', 'Bạn chắc chắn muốn xóa vĩnh viễn tài khoản?', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa vĩnh viễn', style: 'destructive', onPress: () => void wrap('delete', async () => { await authApi.deleteAccount(delPw); await logout(); return 'Đã xóa tài khoản.'; }) },
    ]);

  return (
    <Screen>
      <T v="headline-lg">Cài Đặt</T>
      {msg ? <T v="body-sm" color={msg.ok ? 'secondary' : 'error'} accessibilityRole="alert">{msg.text}</T> : null}

      <Card style={{ gap: 12 }}>
        <T v="headline-md">Hồ sơ & mục tiêu học</T>
        <Field label="Tên hiển thị" value={name} onChangeText={setName} maxLength={100} />
        <Field label="Email" value={user?.email ?? ''} editable={false} />
        <Field label="Mục tiêu hằng ngày (từ)" value={goal} onChangeText={setGoal} keyboardType="number-pad" />
        <Field label="Số câu mỗi phiên" value={sessionSize} onChangeText={setSessionSize} keyboardType="number-pad" />
        <View style={{ gap: 6 }}>
          <T v="label-md">Trình độ khởi điểm</T>
          <PillTabs items={LEVELS.map((l) => ({ key: l, label: l.toUpperCase().replace('HSK', 'HSK ') }))} value={level} onChange={setLevel} />
        </View>
        <Pressable onPress={() => setAutoplay((v) => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: autoplay }}>
          <Row><Icon name={autoplay ? 'check_box' : 'check_box_outline_blank'} size={22} color="primary" /><T>Tự phát âm khi gặp từ</T></Row>
        </Pressable>
        <Button full loading={busy === 'profile'} label="Lưu thay đổi" onPress={saveProfile} />
      </Card>

      <Card style={{ gap: 12 }}>
        <T v="headline-md">Đổi mật khẩu</T>
        <Field placeholder="Mật khẩu hiện tại" value={cur} onChangeText={setCur} secureTextEntry autoCapitalize="none" autoComplete="current-password" />
        <Field placeholder="Mật khẩu mới (tối thiểu 6 ký tự)" value={next} onChangeText={setNext} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
        <Button full variant="tonal" loading={busy === 'pw'} disabled={!cur || next.length < 6} label="Đổi mật khẩu" onPress={() => void wrap('pw', async () => { await authApi.changePassword(cur, next); setCur(''); setNext(''); return 'Đã đổi mật khẩu.'; })} />
      </Card>

      <Card style={{ gap: 12 }}>
        <T v="headline-md">Dữ liệu & tài khoản</T>
        <Button full variant="tonal" icon="download" loading={busy === 'export'} label="Xuất bản sao lưu (JSON)" onPress={() => void exportData()} />
        <Button full variant="tonal" icon="logout" label="Đăng xuất" onPress={() => void logout()} />
        <T v="body-sm" color="on-surface-variant">Xóa tài khoản sẽ xóa vĩnh viễn toàn bộ từ vựng, tiến độ và thành tích của bạn.</T>
        <Field placeholder="Nhập mật khẩu để xác nhận" value={delPw} onChangeText={setDelPw} secureTextEntry autoCapitalize="none" />
        <Button full variant="error-soft" loading={busy === 'delete'} disabled={!delPw} label="Xóa tài khoản" onPress={confirmDelete} />
      </Card>
    </Screen>
  );
}
