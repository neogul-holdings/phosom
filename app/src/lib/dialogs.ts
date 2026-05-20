// Shared confirmation/alert dialogs. Centralising the wording keeps
// destructive flows consistent and stops every caller from re-typing
// the same boilerplate.
//
// Bodies route through the in-app DialogProvider via
// getDialogController() so OS-styled Alert.alert no longer appears in
// branded flows. The provider's call signatures mirror Alert's
// imperative shape, so call sites of these helpers do not change.

import { router } from 'expo-router';

import { getDialogController } from './dialogController';

type ConfirmDeleteArgs = {
  name: string;
  onDelete: () => void | Promise<void>;
};

export function confirmDelete({ name, onDelete }: ConfirmDeleteArgs): void {
  void getDialogController()
    .confirm({
      title: '삭제',
      message: `"${name}"을(를) 삭제할까요? 되돌릴 수 없어요.`,
      confirmText: '삭제',
      destructive: true,
    })
    .then((ok) => {
      if (ok) void onDelete();
    });
}

type ConfirmRestoreArgs = {
  name: string;
  onRestore: () => void | Promise<void>;
};

export function confirmRestoreOriginal({ name, onRestore }: ConfirmRestoreArgs): void {
  void getDialogController()
    .confirm({
      title: '원본으로 되돌리기',
      message: `"${name}"에 적용한 수정 내용이 사라지고 원본 상태로 돌아가요. 되돌릴 수 없어요.`,
      confirmText: '되돌리기',
      destructive: true,
    })
    .then((ok) => {
      if (ok) void onRestore();
    });
}

export function promptLogin(message: string): void {
  void getDialogController()
    .confirm({
      title: '로그인이 필요해요',
      message,
      confirmText: '로그인',
    })
    .then((ok) => {
      if (ok) router.push('/login');
    });
}

export function alertActionFailed(title: string, error: unknown): void {
  const msg = (error as { message?: string } | null)?.message ?? '잠시 후 다시 시도해 주세요.';
  void getDialogController().alert({ title, message: msg });
}

type ConfirmWithdrawArgs = {
  onConfirm: () => void | Promise<void>;
};

export function confirmWithdraw({ onConfirm }: ConfirmWithdrawArgs): void {
  void getDialogController()
    .confirm({
      title: '회원 탈퇴',
      message:
        '계정과 관련된 정보가 모두 삭제돼요. 탈퇴 후 30일간 같은 닉네임은 다시 사용할 수 없어요.',
      confirmText: '탈퇴',
      destructive: true,
    })
    .then((ok) => {
      if (ok) void onConfirm();
    });
}
