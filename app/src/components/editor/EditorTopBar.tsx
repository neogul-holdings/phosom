import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Spacing, ThemeA } from '@/constants/theme';

type Props = {
  canUndo: boolean;
  canRedo: boolean;
  onClose: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onShuffle: () => void;
  onSave: () => void;
};

export function EditorTopBar({ canUndo, canRedo, onClose, onUndo, onRedo, onShuffle, onSave }: Props) {
  return (
    <View style={styles.bar}>
      <Pressable style={styles.iconBtn} onPress={onClose}>
        <Icon name="close" size={18} color={ThemeA.ink} />
      </Pressable>
      <Pressable
        style={[styles.iconBtn, { opacity: canUndo ? 1 : 0.35 }]}
        onPress={onUndo}
        disabled={!canUndo}>
        <Icon name="rotate" size={18} color={ThemeA.ink} />
      </Pressable>
      <Pressable
        style={[styles.iconBtn, { opacity: canRedo ? 1 : 0.35 }]}
        onPress={onRedo}
        disabled={!canRedo}>
        <View style={{ transform: [{ scaleX: -1 }] }}>
          <Icon name="rotate" size={18} color={ThemeA.ink} />
        </View>
      </Pressable>
      <View style={{ flex: 1 }} />
      <Pressable style={styles.iconBtn} onPress={onShuffle}>
        <Icon name="shuffle" size={18} color={ThemeA.ink} />
      </Pressable>
      <Pressable style={styles.saveBtn} onPress={onSave}>
        <Text style={styles.saveBtnText}>저장</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingHorizontal: Spacing.four,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ThemeA.bg,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: ThemeA.ink,
  },
  saveBtnText: { color: ThemeA.bg, fontWeight: '700', fontSize: 13 },
});
