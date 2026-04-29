// Shared confirmation/alert dialogs. Centralizing the wording here keeps
// the destructive flows consistent across mypage and frame-detail and
// stops every caller from re-typing the same Alert.alert boilerplate.

import { Alert } from 'react-native';
import { router } from 'expo-router';

type ConfirmDeleteArgs = {
  name: string;
  onDelete: () => void | Promise<void>;
};

export function confirmDeleteFrame({ name, onDelete }: ConfirmDeleteArgs): void {
  Alert.alert(
    '프레임 삭제',
    `"${name}"을(를) 삭제할까요? 되돌릴 수 없어요.`,
    [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: () => void onDelete() },
    ],
  );
}

export function promptLogin(message: string): void {
  Alert.alert('로그인이 필요해요', message, [
    { text: '취소', style: 'cancel' },
    { text: '로그인', onPress: () => router.push('/login') },
  ]);
}

export function alertActionFailed(title: string, error: unknown): void {
  const msg = (error as { message?: string } | null)?.message ?? '잠시 후 다시 시도해 주세요.';
  Alert.alert(title, msg);
}
