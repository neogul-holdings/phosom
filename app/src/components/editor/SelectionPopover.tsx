import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, IconName } from '@/components/Icon';
import { ThemeA } from '@/constants/theme';

type Props = {
  // Display-pixel bounds of the selected element (pre-rotation).
  x: number;
  y: number;
  width: number;
  height: number;
  // Canvas display size, used to clamp the popover within bounds.
  canvasWidth: number;
  canvasHeight: number;
  canCrop?: boolean;
  onReorderUp: () => void;
  onReorderDown: () => void;
  onCrop?: () => void;
  onDelete: () => void;
};

const ANCHOR_OFFSET = 6;
const EDGE_PAD = 4;
const BAR_HEIGHT_FALLBACK = 36;

export function SelectionPopover({
  x,
  y,
  width,
  height,
  canvasWidth,
  canvasHeight,
  canCrop,
  onReorderUp,
  onReorderDown,
  onCrop,
  onDelete,
}: Props) {
  // popW/popH are 0 on first render; hide the bar until we know its size so
  // it doesn't flash off-center / off-axis.
  const [popW, setPopW] = useState(0);
  const [popH, setPopH] = useState(0);

  const centerX = x + width / 2;
  const rawLeft = centerX - popW / 2;
  const maxLeft = Math.max(EDGE_PAD, canvasWidth - popW - EDGE_PAD);
  const left = popW === 0 ? centerX : Math.max(EDGE_PAD, Math.min(maxLeft, rawLeft));

  // Default placement: just below the element. If that overflows the canvas
  // bottom, fall back to just above the element so the bar stays visible.
  const barH = popH || BAR_HEIGHT_FALLBACK;
  const belowTop = y + height + ANCHOR_OFFSET;
  const aboveTop = y - ANCHOR_OFFSET - barH;
  const top =
    belowTop + barH <= canvasHeight - EDGE_PAD || aboveTop < EDGE_PAD ? belowTop : aboveTop;

  return (
    <View
      onLayout={(e) => {
        setPopW(e.nativeEvent.layout.width);
        setPopH(e.nativeEvent.layout.height);
      }}
      style={[
        styles.bar,
        {
          top,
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
