import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { authApi } from '../api';
import { ApiError, errorMessage } from '../api/client';
import Icon from '../components/Icon';
import Screen from '../components/Screen';
import { Button, Card, Field, Row, T } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';

/**
 * Email đặt lại mật khẩu chứa liên kết của website (`…/reset-password#token=<token>`).
 * Người dùng dán cả liên kết hoặc chỉ token; ta lấy phần token ra.
 */
export function extractToken(input: string): string {
  const text = input.trim();
  const m = text.match(/[#?&]token=([^&#\s]+)/);
  return decodeURIComponent(m ? m[1] : text).trim();
}

export default function ResetPasswordScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [link, setLink] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async () => {
    if (busy) return;
    const token = extractToken(link);
    if (!token) return setError('Hãy dán liên kết (hoặc mã token) trong email đặt lại mật khẩu.');
    if (password.length < 6) return setError('Mật khẩu cần ít nhất 6 ký tự.');
    if (password.length > 72) return setError('Mật khẩu quá dài (tối đa 72 ký tự).');
    if (password !== confirm) return setError('Mật khẩu xác nhận không khớp.');
    setBusy(true);
    setError(null);
    try {
      await authApi.resetPassword(token, password);
      setDone(true);
    } catch (e) {
      if (e instanceof ApiError && e.status === 400 && (!e.fieldErrors || e.fieldErrors.token)) setInvalid(true); // token sai / hết hạn / đã dùng
      else if (e instanceof ApiError && e.fieldErrors?.newPassword) setError(e.fieldErrors.newPassword[0]);
      else setError(errorMessage(e, 'Không đặt lại được mật khẩu. Vui lòng thử lại.'));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Screen>
        <Card padding={20} style={{ gap: 12 }}>
          <T v="headline-md">Đã đặt lại mật khẩu</T>
          <T color="on-surface-variant">Các phiên đăng nhập cũ đã bị đăng xuất. Hãy đăng nhập bằng mật khẩu mới.</T>
          <Button full label="Đến trang đăng nhập" onPress={() => nav.popTo('Auth')} />
        </Card>
      </Screen>
    );
  }
  if (invalid) {
    return (
      <Screen>
        <Card padding={20} style={{ gap: 12 }}>
          <T v="headline-md">Liên kết không dùng được</T>
          <T color="on-surface-variant">Liên kết đặt lại mật khẩu không hợp lệ, đã hết hạn hoặc đã được sử dụng.</T>
          <Button full label="Yêu cầu liên kết mới" onPress={() => nav.replace('ForgotPassword')} />
          <T v="label-md" color="primary" onPress={() => nav.popTo('Auth')}>← Quay lại đăng nhập</T>
        </Card>
      </Screen>
    );
  }
  return (
    <Screen>
      <Card padding={20} style={{ gap: 16 }}>
        <View>
          <T v="headline-md">Đặt mật khẩu mới</T>
          <T color="on-surface-variant">Dán liên kết trong email, rồi nhập mật khẩu mới cho tài khoản của bạn (6–72 ký tự).</T>
        </View>
        <Field label="Liên kết (hoặc token) trong email" placeholder="…/reset-password#token=…" value={link} onChangeText={setLink} autoCapitalize="none" autoCorrect={false} multiline />
        <Field label="Mật khẩu mới" value={password} onChangeText={setPassword} secureTextEntry={!show} autoCapitalize="none" autoComplete="new-password" />
        <Field label="Nhập lại mật khẩu" value={confirm} onChangeText={setConfirm} secureTextEntry={!show} autoCapitalize="none" autoComplete="new-password" />
        <Pressable onPress={() => setShow((v) => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: show }}>
          <Row><Icon name={show ? 'check_box' : 'check_box_outline_blank'} size={22} color="primary" /><T>Hiện mật khẩu</T></Row>
        </Pressable>
        {error ? <T v="body-sm" color="error">{error}</T> : null}
        <Button full loading={busy} label={busy ? 'Đang lưu…' : 'Đặt lại mật khẩu'} onPress={() => void submit()} />
      </Card>
    </Screen>
  );
}
