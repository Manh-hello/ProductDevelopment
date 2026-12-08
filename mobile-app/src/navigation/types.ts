import type { NavigatorScreenParams } from '@react-navigation/native';
import type { CatalogScope } from '../api/types';
import type { PracticeKind } from '../lib/practiceConfigs';

export type TabParamList = {
  Dashboard: undefined;
  Vocabulary: undefined;
  PracticeHub: undefined;
  Sentences: { word?: string } | undefined;
  Menu: undefined;
};

export type RootStackParamList = {
  Auth: undefined;
  ForgotPassword: undefined;
  ResetPassword: undefined;
  Main: NavigatorScreenParams<TabParamList> | undefined;
  VocabularyDetail: { id: string };
  VocabularyForm: { id?: string } | undefined;
  Library: { scope?: CatalogScope } | undefined;
  Practice: { kind: PracticeKind; scope?: CatalogScope; size?: number };
  SessionResult: { sessionId: string; variant: 'practice' | 'review'; navFrom?: PracticeKind };
  Statistics: undefined;
  Achievements: undefined;
  Notifications: undefined;
  Settings: undefined;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
