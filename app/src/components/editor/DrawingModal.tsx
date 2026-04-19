import React, { RefObject } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DrawingBoard, DrawingBoardHandle } from '@/components/editor/DrawingBoard';
import { DRAW_COLORS, DRAW_SIZES } from '@/components/editor/editorConstants';
import { Icon } from '@/components/Icon';
import { Spacing, ThemeA } from '@/constants/theme';

type Props = {
  visible: boolean;
  boardRef: RefObject<DrawingBoardHandle | null>;
  color: string;
  size: number;
  setColor: (c: string) => void;
  setSize: (s: number) => void;
  onClose: () => void;
  onCommit: () => void;
};

export function DrawingModal({
  visible,
  boardRef,
  color,
  size,
  setColor,
  setSize,
  onClose,
  onCommit,
}: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#fff', paddingTop: insets.top + 8 }}>
        <View style={styles.topBar}>
          <Pressable style={styles.iconBtn} onPress={onClose}>
            <Icon name="close" size={18} color={ThemeA.ink} />
          </Pressable>
          <Text style={{ flex: 1, textAlign: 'center', fontWeight: '700', color: ThemeA.ink }}>
            그리기
          </Text>
          <Pressable style={styles.iconBtn} onPress={() => boardRef.current?.clear()}>
            <Icon name="trash" size={18} color={ThemeA.ink} />
          </Pressable>
          <Pressable onPress={onCommit} style={[styles.saveBtn, { marginLeft: 6 }]}>
            <Text style={styles.saveBtnText}>추가</Text>
          </Pressable>
        </View>

        <View style={styles.board}>
          <DrawingBoard ref={boardRef} color={color} strokeWidth={size} style={{ flex: 1 }} />
        </View>

        <View style={styles.brushBar}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {DRAW_SIZES.map((s) => (
              <Pressable
                key={s}
                onPress={() => setSize(s)}
                style={[styles.sizeBtn, { backgroundColor: size === s ? ThemeA.bg : 'transparent' }]}>
                <View
                  style={{
                    width: s * 2 + 2,
                    height: s * 2 + 2,
                    borderRadius: s + 1,
                    backgroundColor: color,
                  }}
                />
              </Pressable>
            ))}
            <View style={{ flex: 1 }} />
            {DRAW_COLORS.map((c) => (
              <Pressable
                key={c}
                onPress={() => setColor(c)}
                style={[
                  styles.colorDot,
                  {
                    backgroundColor: c,
                    borderColor: color === c ? ThemeA.accent : 'transparent',
                  },
                ]}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  topBar: {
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
  board: {
    flex: 1,
    margin: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ThemeA.line,
    overflow: 'hidden',
  },
  brushBar: { padding: 16, gap: 12, backgroundColor: ThemeA.bg2 },
  sizeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
  },
});
