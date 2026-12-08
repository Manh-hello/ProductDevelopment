import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../components/Icon';
import DashboardScreen from '../screens/DashboardScreen';
import MenuScreen from '../screens/MenuScreen';
import PracticeHubScreen from '../screens/PracticeHubScreen';
import SentencesScreen from '../screens/SentencesScreen';
import VocabularyScreen from '../screens/VocabularyScreen';
import { colors, fonts } from '../theme';
import type { TabParamList } from './types';

const Tab = createBottomTabNavigator<TabParamList>();

/** Tên mục lấy từ Sidebar của website; các mục còn lại nằm trong tab Menu. */
const TABS: { name: keyof TabParamList; label: string; icon: string }[] = [
  { name: 'Dashboard', label: 'Tổng quan', icon: 'grid_view' },
  { name: 'Vocabulary', label: 'Kho từ', icon: 'auto_stories' },
  { name: 'PracticeHub', label: 'Luyện tập', icon: 'model_training' },
  { name: 'Sentences', label: 'Luyện câu', icon: 'edit_note' },
  { name: 'Menu', label: 'Menu', icon: 'menu' },
];

export default function MainTabs() {
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors['primary-container'],
        tabBarInactiveTintColor: colors['on-surface-variant'],
        tabBarLabelStyle: { fontFamily: fonts.sansSemi, fontSize: 11 },
        tabBarStyle: { backgroundColor: colors['surface-container-low'], borderTopColor: colors['surface-container-high'], height: 56 + insets.bottom, paddingBottom: insets.bottom + 4, paddingTop: 4 },
      }}
    >
      {TABS.map((t) => (
        <Tab.Screen
          key={t.name}
          name={t.name}
          component={{ Dashboard: DashboardScreen, Vocabulary: VocabularyScreen, PracticeHub: PracticeHubScreen, Sentences: SentencesScreen, Menu: MenuScreen }[t.name] as never}
          options={{ title: t.label, tabBarIcon: ({ color }) => <Icon name={t.icon} size={24} color={color} /> }}
        />
      ))}
    </Tab.Navigator>
  );
}
