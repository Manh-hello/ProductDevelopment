import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { colors, radius } from '../theme';
import type { ApiState } from '../lib/useApi';
import Icon from './Icon';
import { Button, T } from './ui';

export function Loading({ label = 'Đang tải...' }: { label?: string }) {
  return (
    <View style={{ minHeight: 160, alignItems: 'center', justifyContent: 'center', gap: 8, flexDirection: 'row' }}>
      <ActivityIndicator color={colors.primary} />
      <T color="on-surface-variant">{label}</T>
    </View>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={{ alignItems: 'center', gap: 8, borderRadius: radius.xl, backgroundColor: colors['error-container'], padding: 24 }}>
      <Icon name="error" size={24} color="on-error-container" />
      <T color="on-error-container" style={{ textAlign: 'center' }}>{message}</T>
      {onRetry ? <Button label="Thử lại" variant="danger" small onPress={onRetry} /> : null}
    </View>
  );
}

export function EmptyState({ icon = 'inbox', title, hint, action }: { icon?: string; title: string; hint?: string; action?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', gap: 8, paddingVertical: 32, paddingHorizontal: 8 }}>
      <Icon name={icon} size={48} color="outline" />
      <T v="title-sm" style={{ textAlign: 'center' }}>{title}</T>
      {hint ? <T color="on-surface-variant" style={{ textAlign: 'center' }}>{hint}</T> : null}
      {action}
    </View>
  );
}

/** Hiển thị loading / lỗi / nội dung cho một ApiState. */
export default function PageState<T2>({ state, children }: { state: ApiState<T2>; children: (data: T2) => ReactNode }) {
  if (state.loading && !state.data) return <Loading />;
  if (state.error && !state.data) return <ErrorBox message={state.error} onRetry={state.reload} />;
  if (!state.data) return null;
  return <>{children(state.data)}</>;
}
