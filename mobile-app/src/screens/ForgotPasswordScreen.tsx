import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { authApi } from '../api';
import { errorMessage } from '../api/client';
import Screen from '../components/Screen';
import { Button, Card, Field, T } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { colors, radius } from '../theme';

const RESEND_SECONDS = 60;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const submit = async () => {
    if (sending || cooldown > 0) return;
    const value = email.trim();
    if (!EMAIL_RE.test(value)) return setError('Vui lòng nhập một địa chỉ email hợp lệ.');
    setSending(true);
    setError(null);
    try {
      await authApi.forgotPassword(value);
      setSent(true);
      setCooldown(RESEND_SECONDS);
    } catch (e) {
      // 0 = lỗi mạng, 503 = server chưa cấu hình email, 429 = quá giới hạn: hiển thị đúng thông điệp từ API.
      setError(errorMessage(e, 'Không gửi được yêu cầu. Vui lòng thử lại.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <Screen>
      <Card padding={20} style={{ gap: 16 }}>
        <View>
          <T v="headline-md">Quên mật khẩu</T>
          <T color="on-surface-variant">Nhập email tài khoản, chúng tôi sẽ gửi liên kết để bạn đặt mật khẩu mới.</T>
        </View>
        {sent ? (
          <View style={{ gap: 12 }}>
            <View accessibilityRole="alert" style={{ backgroundColor: colors['secondary-container'], borderRadius: radius.xl, padding: 12 }}>
              <T v="body-sm" color="on-secondary-container">
                Nếu email này đã đăng ký, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu trong ít phút. Hãy kiểm tra cả thư mục spam. Liên kết chỉ dùng được một lần và sẽ hết hạn sau một thời gian ngắn.
              </T>
            </View>
            <Button variant="tonal" full loading={sending} disabled={cooldown > 0} label={cooldown > 0 ? `Gửi lại sau ${cooldown}s` : 'Gửi lại email'} onPress={() => void submit()} />
            <Button full label="Đã có liên kết? Đặt mật khẩu mới" onPress={() => nav.navigate('ResetPassword')} />
            {error ? <T v="body-sm" color="error">{error}</T> : null}
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            <Field label="Email" placeholder="ban@example.com" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" />
            {error ? <T v="body-sm" color="error">{error}</T> : null}
            <Button full loading={sending} label={sending ? 'Đang gửi…' : 'Gửi liên kết đặt lại'} onPress={() => void submit()} />
          </View>
        )}
        <T v="label-md" color="primary" onPress={() => nav.goBack()}>← Quay lại đăng nhập</T>
      </Card>
    </Screen>
  );
}
