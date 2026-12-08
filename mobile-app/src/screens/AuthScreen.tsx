import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { errorMessage, firstFieldError } from '../api/client';
import Icon from '../components/Icon';
import Screen from '../components/Screen';
import { Button, Card, Field, Row, T } from '../components/ui';
import { useAuth } from '../lib/auth';
import type { RootStackParamList } from '../navigation/types';
import { colors, radius, type } from '../theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIERS = [
  { v: 'hsk1', t: 'HSK 1', s: 'Sơ cấp (150 từ)' },
  { v: 'hsk2', t: 'HSK 2', s: 'Căn bản (300 từ)' },
  { v: 'hsk3', t: 'HSK 3', s: 'Trung cấp (600 từ)' },
  { v: 'hsk4_6', t: 'HSK 4–6', s: 'Cao cấp (1200+)' },
];
const GOALS = [
  { v: 10, t: '10 từ', s: '~5 phút/ngày' },
  { v: 20, t: '20 từ', s: 'Tiêu chuẩn vàng' },
  { v: 30, t: '30 từ', s: 'Cường độ cao' },
];

function Choice({ on, title, sub, onPress }: { on: boolean; title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress}
      style={{ flexGrow: 1, flexBasis: '45%', padding: 12, borderRadius: radius.xl, backgroundColor: on ? colors['primary-fixed'] : colors['surface-container-low'], borderWidth: 2, borderColor: on ? colors.primary : 'transparent' }}
    >
      <T v="title-sm" color={on ? 'on-primary-fixed' : 'on-surface'}>{title}</T>
      <T v="body-sm" color="on-surface-variant">{sub}</T>
    </Pressable>
  );
}

export default function AuthScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { login, register } = useAuth();
  const [reg, setReg] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [tier, setTier] = useState('hsk1');
  const [goal, setGoal] = useState(20);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    if (reg && !name.trim()) return setError('Vui lòng nhập tên hiển thị.');
    if (!EMAIL_RE.test(email.trim())) return setError('Vui lòng nhập email hợp lệ.');
    if (password.length < 6) return setError('Mật khẩu cần tối thiểu 6 ký tự.');
    setError(null);
    setBusy(true);
    try {
      if (reg) await register({ name: name.trim(), email: email.trim(), password, dailyGoal: goal, level: tier });
      else await login(email.trim(), password);
      // AuthProvider đổi trạng thái ⇒ RootNavigator tự chuyển sang màn hình chính.
    } catch (e) {
      setError(firstFieldError(e, errorMessage(e)));
      setBusy(false);
    }
  };

  return (
    <Screen topInset contentStyle={{ paddingTop: 24 }}>
      <Row gap={12}>
        <View style={{ width: 48, height: 48, borderRadius: radius.xl, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <T v="headline-xl" color="on-primary">漢</T>
        </View>
        <View>
          <T v="title-sm" color="primary">HanziSRS • 汉字通</T>
          <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'uppercase' }}>Hệ Thống Trí Nhớ Hàn Lâm</T>
        </View>
      </Row>
      <Card tone="surface-container-low" padding={14}>
        <T v="label-sm" color="primary" style={{ textTransform: 'uppercase' }}>Luận Ngữ • Luận Học</T>
        <T v="headline-xl" style={{ fontSize: 22, lineHeight: 30, marginTop: 4 }}>“温故而知新”</T>
        <T v="body-sm" color="on-surface-variant">"Ôn việc cũ mà biết thêm điều mới, lấy đó làm bậc thầy vậy."</T>
      </Card>

      <Card padding={16} style={{ gap: 16 }}>
        <View style={{ flexDirection: 'row', backgroundColor: colors['surface-container'], borderRadius: radius.xl, padding: 4 }}>
          {[false, true].map((isReg) => (
            <Pressable
              key={String(isReg)} accessibilityRole="tab" accessibilityState={{ selected: reg === isReg }} onPress={() => { setReg(isReg); setError(null); }}
              style={{ flex: 1, paddingVertical: 10, borderRadius: radius.lg, alignItems: 'center', backgroundColor: reg === isReg ? colors['surface-container-lowest'] : 'transparent' }}
            >
              <T v="label-md" color={reg === isReg ? 'primary' : 'on-surface-variant'} style={{ fontFamily: type['label-md'].fontFamily }}>{isReg ? 'Đăng ký tài khoản' : 'Đăng nhập'}</T>
            </Pressable>
          ))}
        </View>

        {reg ? <Field label="Tên hiển thị" placeholder="Nguyễn Văn A" value={name} onChangeText={setName} maxLength={100} autoComplete="name" /> : null}
        <Field label="Thư điện tử (Email)" hint={reg ? 'Được dùng để khôi phục SRS' : undefined} placeholder="hocgia@hanzisrs.edu.vn" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" />
        <View style={{ gap: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="label-md" style={{ fontFamily: type['label-md'].fontFamily }}>Mật khẩu</T>
            {!reg ? <T v="label-md" color="primary" onPress={() => nav.navigate('ForgotPassword')}>Quên mật khẩu?</T> : null}
          </Row>
          <View>
            <Field placeholder="••••••••••••" value={password} onChangeText={setPassword} secureTextEntry={!showPw} autoCapitalize="none" autoCorrect={false} autoComplete={reg ? 'new-password' : 'current-password'} textContentType={reg ? 'newPassword' : 'password'} inputStyle={{ paddingRight: 48 }} />
            <Pressable accessibilityRole="button" accessibilityLabel="Ẩn hoặc hiện mật khẩu" onPress={() => setShowPw((v) => !v)} hitSlop={8} style={{ position: 'absolute', right: 14, top: 13 }}>
              <Icon name={showPw ? 'visibility_off' : 'visibility'} size={22} color="on-surface-variant" />
            </Pressable>
          </View>
        </View>

        {reg ? (
          <>
            <View style={{ gap: 8 }}>
              <T v="label-md" style={{ fontFamily: type['label-md'].fontFamily }}>Trình độ khởi điểm</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {TIERS.map((t) => <Choice key={t.v} on={tier === t.v} title={t.t} sub={t.s} onPress={() => setTier(t.v)} />)}
              </View>
            </View>
            <View style={{ gap: 8 }}>
              <T v="label-md" style={{ fontFamily: type['label-md'].fontFamily }}>Mục tiêu rèn luyện mỗi ngày</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {GOALS.map((g) => <Choice key={g.v} on={goal === g.v} title={g.t} sub={g.s} onPress={() => setGoal(g.v)} />)}
              </View>
            </View>
          </>
        ) : null}

        {error ? <T v="body-sm" color="error" accessibilityRole="alert" >{error}</T> : null}
        <Button full loading={busy} iconRight="arrow_forward" label={busy ? 'Đang xử lý...' : reg ? 'Bắt đầu hành trình tiếng Trung' : 'Tiến vào Giảng đường Hanzi'} onPress={() => void submit()} />
      </Card>
    </Screen>
  );
}
