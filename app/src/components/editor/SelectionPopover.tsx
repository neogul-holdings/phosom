import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, IconName } from '@/components/Icon';
import { ThemeA } from '@/constants/theme';

type Props = {
  // Display-pixel bounds of the selected element (pre-rotation).
  x: number;
  y: number;
  width: number;
  // Canvas display width, used to clamp the popover horizontally.
  canvasWidth: number;
  canCrop?: boolean;
  onReorderUp: () => void;
  onReorderDown: () => void;
  onCrop?: () => void;
  onDelete: () => void;
};

const ANCHOR_OFFSET = 6;
const EDGE_PAD = 4;

export function SelectionPopover({
  x,
  y,
  width,
  canvasWidth,
  canCrop,
  onReorderUp,
  onReorderDown,
  onCrop,
  onDelete,
}: Props) {
  // popW is 0 on first render; hide the bar until we know its width so it
  // doesn't flash off-center.
  const [popW, setPopW] = useState(0);

  const centerX = x + width / 2;
  const rawLeft = centerX - popW / 2;
  const maxLeft = Math.max(EDGE_PAD, canvasWidth - popW - EDGE_PAD);
  const left = popW === 0 ? centerX : Math.max(EDGE_PAD, Math.min(maxLeft, rawLeft));

  return (
    <View
      onLayout={(e) => setPopW(e.nativeEvent.layout.width)}
      style={[
        styles.bar,
        {
          top: Math.max(EDGE_PAD, y + ANCHOR_OFFSET),
          left,
          opacity: popW === 0 ? 0 : 1,
        },
      ]}>
      <Btn icon="chevron-up" onPress={onReorderUp} />
      <Btn icon="chevron-down" onPress={onReorderDown} />
      {canCrop && onCrop && <Btn icon="crop" onPress={onCrop} />}
      <Btn icon="trash" onPress={onDelete} danger />
    </View>
  );
}

function Btn({
  icon,
  onPress,
  danger,
}: {
  icon: IconName;
  onPress: () => void;
  danger?: boolean;
}) {
  const color = danger ? ThemeA.danger : ThemeA.ink;
  return (
    <Pressable onPress={onPress} style={styles.btn} hitSlop={6}>
      <Icon name={icon} size={16} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ThemeA.bg,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: ThemeA.line,
    paddingHorizontal: 4,
    paddingVertical: 3,
    gap: 2,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  btn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
