import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { View } from 'react-native';
import { dashboardApi } from '../api';
import type { SkillScore } from '../api/types';
import Icon from '../components/Icon';
import Screen from '../components/Screen';
import { Button, Card, Chip, ProgressBar, Row, T } from '../components/ui';
import { useAuth } from '../lib/auth';
import type { PracticeKind } from '../lib/practiceConfigs';
import useApi from '../lib/useApi';
import type { RootStackParamList } from '../navigation/types';
import { colors, type, type ColorName } from '../theme';

type Nav = NativeStackNavigationProp<RootStackParamList>;

/** Độ chính xác THẬT theo nhóm kỹ năng; chưa có lượt nào thì nói rõ là chưa có dữ liệu. */
function SkillBar({ skill, loading }: { skill?: SkillScore; loading: boolean }) {
  const acc = skill?.accuracy ?? null;
  const tone: ColorName = acc === null ? 'surface-container-highest' : acc >= 80 ? 'secondary' : acc >= 60 ? 'primary-container' : 'error';
  return (
    <View style={{ gap: 4 }}>
      <T v="label-md" color="on-surface-variant">Chính xác ({skill?.label ?? 'kỹ năng này'}): {loading ? '…' : acc === null ? 'Chưa có dữ liệu' : `${acc}% • ${skill?.attempts} lượt`}</T>
      <ProgressBar pct={acc ?? 0} color={tone} height={6} />
    </View>
  );
}

const MODES: { kind: PracticeKind; icon: string; han: string; tag: string; title: string; sub: string; desc: string; skill: string; meta: string }[] = [
  { kind: 'quiz', icon: 'psychology', han: '識', tag: 'Cơ bản • Nhận diện', title: 'Trắc Nghiệm Thuận', sub: 'Quiz: Hán tự → Nghĩa tiếng Việt', desc: 'Quan sát chữ Hán gốc kết hợp nhận thức trực quan để tìm tầng nghĩa tiếng Việt tương ứng.', skill: 'recognition', meta: '10 Câu • Thích ứng' },
  { kind: 'reverse-quiz', icon: 'sync_alt', han: '憶', tag: 'Active Recall cốt lõi', title: 'Trắc Nghiệm Ngược', sub: 'Reverse: Nghĩa → Nhớ Hán tự', desc: 'Kích hoạt vùng gợi nhớ chủ động. Đi từ nghĩa khái niệm để tái hiện chính xác chữ Hán.', skill: 'recognition', meta: '10 Câu • Thử thách' },
  { kind: 'pinyin', icon: 'spellcheck', han: '音', tag: 'Phát âm & Thanh điệu 1-4', title: 'Pinyin & Thanh Điệu', sub: 'Pinyin, thanh 1-4 & biến điệu', desc: 'Rèn độ nhạy nguyên âm, phụ âm kép và nhận biết biến âm quy tắc chuẩn Bắc Kinh.', skill: 'pinyin', meta: 'Chọn nhanh & Ghép vần' },
  { kind: 'listening', icon: 'headphones', han: '聽', tag: 'Audio bản xứ', title: 'Luyện Nghe Phản Xạ', sub: 'Listening: Âm điệu → Chữ Hán', desc: 'Phát triển phản xạ thính giác không phụ thuộc vào phiên âm chữ Latin.', skill: 'listening', meta: 'Tốc độ: 1.0x' },
  { kind: 'writing', icon: 'draw', han: '寫', tag: 'Chính tả & Bộ thủ', title: 'Viết & Nét Bút Thuận', sub: 'Stroke Order: Quy tắc bút thuận', desc: 'Tự viết chữ Hán rồi đối chiếu đáp án và tự chấm. Có thể gửi nét viết cho model nhận diện (khi máy chủ đã cấu hình).', skill: 'writing', meta: 'Khung chữ Mễ Điền (米)' },
  { kind: 'sentence-order', icon: 'chat_bubble', han: '句', tag: 'Ứng dụng & Ngữ pháp', title: 'Câu & Ngữ Cảnh AI', sub: 'Context: Sắp xếp & Điền khuyết', desc: 'Đưa Hán tự vào câu thực chiến: sắp xếp câu, điền khuyết từ hợp ngữ cảnh.', skill: 'sentence', meta: 'Hội thoại đời sống' },
];

export default function PracticeHubScreen() {
  const nav = useNavigation<Nav>();
  const { summary } = useAuth();
  const skills = useApi(() => dashboardApi.skills(), []);
  const skillOf = (key: string) => skills.data?.find((k) => k.key === key);
  const go = (kind: PracticeKind) => nav.navigate('Practice', { kind });

  return (
    <Screen header refreshing={skills.refreshing} onRefresh={skills.reload}>
      <View style={{ gap: 4 }}>
        <T v="label-sm" color="primary" style={{ textTransform: 'uppercase' }}>Lục Tầng Ký Ức • 六层记忆</T>
        <T v="headline-lg">Trung Tâm Luyện Tập Đa Chiều</T>
        <T color="on-surface-variant">Chọn hình thức rèn luyện theo 6 tầng phản xạ trí nhớ. Hệ thống tự động cân bằng tỷ lệ từ mới, từ đến hạn và các từ thường sai.</T>
      </View>

      <Card padding={20} style={{ gap: 10 }}>
        <Chip small icon="auto_awesome" label="Khuyên dùng hôm nay" bg="secondary-container" fg="on-secondary-container" />
        <T v="headline-md">Phiên Luyện Tổng Hợp • Dynamic Mixing Session</T>
        <T color="on-surface-variant">Tối ưu hoá đường cong quên Ebbinghaus bằng cách phối trộn giữa nạp kiến thức mới, củng cố và triệt tiêu phản xạ nhầm lẫn.</T>
        <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden' }}>
          <View style={{ width: '20%', backgroundColor: colors['secondary-fixed-dim'] }} />
          <View style={{ width: '50%', backgroundColor: colors.primary }} />
          <View style={{ width: '30%', backgroundColor: colors.tertiary }} />
        </View>
        <T v="body-sm" color="on-surface-variant">20% Từ mới • 50% Đến hạn SRS • 30% Cần củng cố</T>
        <Row gap={6}><Icon name="local_fire_department" size={18} color="tertiary" /><T v="label-md">{summary?.currentStreak ?? 0} Ngày Streak</T></Row>
        <Button full iconRight="arrow_forward" label="Bắt đầu phiên tổng hợp ngay" onPress={() => go('multi')} />
      </Card>

      <View>
        <T v="headline-md">Lục Giác Rèn Luyện (6 Tầng Phản Xạ)</T>
        <T v="body-sm" color="on-surface-variant">Tự do chọn chế độ chuyên sâu độc lập</T>
      </View>
      {MODES.map((m) => (
        <Card key={m.kind} style={{ gap: 8 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Chip small icon={m.icon} label={m.tag} />
            <T v="headline-xl" color="primary-fixed-dim" style={{ opacity: 0.8 }}>{m.han}</T>
          </Row>
          <T v="title-sm" style={{ fontSize: 18 }}>{m.title}</T>
          <T v="label-md" color="on-surface-variant">{m.sub}</T>
          <T v="body-sm" color="on-surface-variant">{m.desc}</T>
          <SkillBar skill={skillOf(m.skill)} loading={skills.loading} />
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none', flexShrink: 1 }}>{m.meta}</T>
            <Button small iconRight="chevron_right" label="Bắt đầu" onPress={() => go(m.kind)} />
          </Row>
        </Card>
      ))}

      <View>
        <T v="headline-md">Chế Độ Luyện Tập Đặc Biệt</T>
        <T v="body-sm" color="on-surface-variant">Các bộ công cụ tăng tốc phản xạ chuyên biệt cho kỳ thi và vá lỗ hổng kiến thức</T>
      </View>
      {[
        { kind: 'reverse-quiz' as PracticeKind, icon: 'healing', title: 'Chữa Lỗi Sai Gấp', sub: 'Các từ hay nhầm lẫn cần khắc phục', tag: 'Cấp tốc' },
        { kind: 'multi' as PracticeKind, icon: 'flash_on', title: 'Thử Thách Tốc Độ 60s', sub: 'Phản xạ cực hạn • Nhân đôi XP', tag: '2x XP' },
        { kind: 'writing' as PracticeKind, icon: 'account_tree', title: 'Luyện Theo Bộ Thủ', sub: 'Nắm vững 214 Khang Hy', tag: 'Cội nguồn' },
      ].map((x) => (
        <Card key={x.title} padding={14} onPress={() => go(x.kind)}>
          <Row gap={12}>
            <Icon name={x.icon} size={26} color="primary" />
            <View style={{ flex: 1 }}>
              <T v="title-sm">{x.title}</T>
              <T v="body-sm" color="on-surface-variant" style={{ fontFamily: type['body-sm'].fontFamily }}>{x.sub}</T>
            </View>
            <Chip small label={x.tag} bg="tertiary-fixed" fg="on-tertiary-fixed" />
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
