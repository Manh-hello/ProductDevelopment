import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { View } from 'react-native';
import { Loading } from '../components/PageState';
import { useAuth } from '../lib/auth';
import AchievementsScreen from '../screens/AchievementsScreen';
import AuthScreen from '../screens/AuthScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';
import LibraryScreen from '../screens/LibraryScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import PracticeRunnerScreen from '../screens/PracticeRunnerScreen';
import ResetPasswordScreen from '../screens/ResetPasswordScreen';
import SessionResultScreen from '../screens/SessionResultScreen';
import SettingsScreen from '../screens/SettingsScreen';
import StatisticsScreen from '../screens/StatisticsScreen';
import VocabularyDetailScreen from '../screens/VocabularyDetailScreen';
import VocabularyFormScreen from '../screens/VocabularyFormScreen';
import { colors, fonts } from '../theme';
import MainTabs from './MainTabs';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

const headerOptions = {
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: colors.primary,
  headerTitleStyle: { fontFamily: fonts.sansSemi, fontSize: 17, color: colors['on-surface'] },
  headerShadowVisible: false,
  headerBackButtonDisplayMode: 'minimal' as const,
  contentStyle: { backgroundColor: colors.background },
};

export default function RootNavigator() {
  const { status } = useAuth();
  if (status === 'loading') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center' }}>
        <Loading label="Đang khởi động..." />
      </View>
    );
  }
  return (
    <Stack.Navigator screenOptions={headerOptions}>
      {status === 'signedOut' ? (
        <>
          <Stack.Screen name="Auth" component={AuthScreen} options={{ headerShown: false }} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ title: 'Quên mật khẩu' }} />
          <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} options={{ title: 'Đặt mật khẩu mới' }} />
        </>
      ) : (
        <>
          <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
          <Stack.Screen name="VocabularyDetail" component={VocabularyDetailScreen} options={{ title: 'Chi tiết từ vựng' }} />
          <Stack.Screen name="VocabularyForm" component={VocabularyFormScreen} options={({ route }) => ({ title: route.params?.id ? 'Chỉnh sửa từ vựng' : 'Thêm từ vựng mới' })} />
          <Stack.Screen name="Library" component={LibraryScreen} options={{ title: 'Thư Viện Từ Vựng HSK' }} />
          <Stack.Screen name="Practice" component={PracticeRunnerScreen} options={{ headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="SessionResult" component={SessionResultScreen} options={{ title: 'Kết quả phiên', headerBackVisible: false, gestureEnabled: false }} />
          <Stack.Screen name="Statistics" component={StatisticsScreen} options={{ title: 'Thống Kê & Tiến Độ' }} />
          <Stack.Screen name="Achievements" component={AchievementsScreen} options={{ title: 'Thành Tích & Huân Chương' }} />
          <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Thông Báo' }} />
          <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Cài Đặt' }} />
        </>
      )}
    </Stack.Navigator>
  );
}
