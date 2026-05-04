// Visual primitives for the dialog system. All three variants share a
// dimmed backdrop + centred rounded card so the chrome stays
// consistent; only the action row differs.

import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Radii, Spacing, ThemeA } from '@/constants/theme';

import type { ActionsOpts, AlertOpts, ConfirmOpts } from './types';

type BaseProps = {
  onBackdropPress?: () => void;
  children: React.ReactNode;
};

function BaseDialog({ onBackdropPress, children }: BaseProps) {
  return (
    <Modal
      transparent
      visible
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onBackdropPress}>
      <Pressable
        style={styles.overlay}
        onPress={onBackdropPress}
        accessibilityViewIsModal>
        <Pressable
          // Stop the inner Pressable from forwarding taps to the backdrop.
          onPress={() => {}}
          style={styles.card}>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function Header({ title, message }: { title?: string; message?: string }) {
  if (!title && !message) return null;
  return (
    <View style={styles.header}>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

export function MessageDialog({
  title,
  message,
  okText,
  onDismiss,
}: AlertOpts & { onDismiss: () => void }) {
  return (
    <BaseDialog onBackdropPress={onDismiss}>
      <Header title={title} message={message} />
      <View style={styles.buttonRow}>
        <Pressable onPress={onDismiss} style={[styles.button, styles.primary]}>
          <Text style={styles.primaryText}>{okText ?? '확인'}</Text>
        </Pressable>
      </View>
    </BaseDialog>
  );
}

export function ConfirmDialog({
  title,
  message,
  confirmText,
  cancelText,
  destructive,
  onConfirm,
  onCancel,
}: ConfirmOpts & { onConfirm: () => void; onCancel: () => void }) {
  return (
    <BaseDialog onBackdropPress={onCancel}>
      <Header title={title} message={message} />
      <View style={styles.buttonRow}>
        <Pressable onPress={onCancel} style={[styles.button, styles.secondary]}>
          <Text style={styles.secondaryText}>{cancelText ?? '취소'}</Text>
        </Pressable>
        <Pressable
          onPress={onConfirm}
          style={[styles.button, destructive ? styles.destructive : styles.primary]}>
          <Text style={destructive ? styles.destructiveText : styles.primaryText}>
            {confirmText ?? '확인'}
          </Text>
        </Pressable>
      </View>
    </BaseDialog>
  );
}

export function ActionsDialog({
  title,
  message,
  options,
  cancelText,
  onSelect,
  onCancel,
}: ActionsOpts & { onSelect: (idx: number) => void; onCancel: () => void }) {
  return (
    <BaseDialog onBackdropPress={onCancel}>
      <Header title={title} message={message} />
      <View style={styles.actionList}>
        {options.map((opt, idx) => (
          <Pressable
            key={idx}
            onPress={() => onSelect(idx)}
            style={[styles.button, opt.style === 'destructive' ? styles.destructive : styles.primary]}>
            <Text
              style={
                opt.style === 'destructive' ? styles.destructiveText : styles.primaryText
              }>
              {opt.label}
            </Text>
          </Pressable>
        ))}
        <Pressable onPress={onCancel} style={[styles.button, styles.secondary]}>
          <Text style={styles.secondaryText}>{cancelText ?? '취소'}</Text>
        </Pressable>
      </View>
    </BaseDialog>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(20,15,8,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.five,
  },
  card: {
    backgroundColor: ThemeA.card,
    borderRadius: Radii.xl,
    paddingTop: Spacing.six,
    paddingHorizontal: Spacing.five,
    paddingBottom: Spacing.four,
    width: '100%',
    maxWidth: 360,
    gap: Spacing.four,
  },
  header: { gap: Spacing.two },
  title: { fontSize: 16, fontWeight: '700', color: ThemeA.ink, textAlign: 'center' },
  message: { fontSize: 14, color: ThemeA.ink2, textAlign: 'center', lineHeight: 20 },
  buttonRow: { flexDirection: 'row', gap: Spacing.two },
  actionList: { gap: Spacing.two },
  button: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: ThemeA.accent },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  destructive: { backgroundColor: ThemeA.danger },
  destructiveText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  secondary: { backgroundColor: ThemeA.bg2 },
  secondaryText: { color: ThemeA.ink, fontWeight: '600', fontSize: 14 },
});
