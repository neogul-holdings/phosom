// Reanimated styles that keep the bottom panel and canvas from being
// covered by the soft keyboard.
//
// `bottomPanelStyle` floats the panel above the keyboard. `canvasShiftStyle`
// scrolls the canvas up only by the residual overlap that remains after
// the panel reservation, and only while a text element is mid-edit.

import { useEffect } from 'react';
import {
  useAnimatedKeyboard,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

const BOTTOM_PANEL_RESERVE = 220;

export function useEditorKeyboardShift(editingId: string | null) {
  const keyboard = useAnimatedKeyboard();
  const editingActive = useSharedValue(0);

  useEffect(() => {
    editingActive.value = editingId ? 1 : 0;
  }, [editingId, editingActive]);

  const bottomPanelStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -keyboard.height.value }],
  }));

  const canvasShiftStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY:
          -editingActive.value * Math.max(0, keyboard.height.value - BOTTOM_PANEL_RESERVE),
      },
    ],
  }));

  return { bottomPanelStyle, canvasShiftStyle };
}
