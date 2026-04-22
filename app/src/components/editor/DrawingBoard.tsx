// Overlay drawing surface. Captures strokes into an SVG inside a View that
// view-shot can grab as a PNG. When the user commits, it returns the image
// URI so the editor can add it as a drawImage op with kind='drawing'.

import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { GestureResponderEvent, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';

type Stroke = { d: string; color: string; width: number };

export type DrawingBoardHandle = {
  captureAsPng: () => Promise<string>;
  clear: () => void;
  hasStrokes: () => boolean;
};

type Props = {
  color: string;
  strokeWidth: number;
  style?: any;
};

export const DrawingBoard = forwardRef<DrawingBoardHandle, Props>(function DrawingBoard(
  { color, strokeWidth, style },
  ref,
) {
  const viewRef = useRef<View>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [current, setCurrent] = useState<Stroke | null>(null);

  useImperativeHandle(ref, () => ({
    captureAsPng: async () => {
      if (!viewRef.current) throw new Error('Drawing view missing');
      return await captureRef(viewRef.current, { format: 'png', quality: 1 });
    },
    clear: () => {
      setStrokes([]);
      setCurrent(null);
    },
    hasStrokes: () => strokes.length > 0 || !!current,
  }));

  const onStart = (e: GestureResponderEvent) => {
    const { locationX, locationY } = e.nativeEvent;
    setCurrent({ d: `M${locationX.toFixed(1)},${locationY.toFixed(1)}`, color, width: strokeWidth });
  };

  const onMove = (e: GestureResponderEvent) => {
    setCurrent((prev) => {
      if (!prev) return prev;
      const { locationX, locationY } = e.nativeEvent;
      return { ...prev, d: `${prev.d} L${locationX.toFixed(1)},${locationY.toFixed(1)}` };
    });
  };

  const onEnd = () => {
    if (current) setStrokes((s) => [...s, current]);
    setCurrent(null);
  };

  return (
    <View
      ref={viewRef}
      collapsable={false}
      style={[{ backgroundColor: 'transparent' }, style]}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={onStart}
      onResponderMove={onMove}
      onResponderRelease={onEnd}
      onResponderTerminate={onEnd}>
      <Svg style={StyleSheet.absoluteFill}>
        {strokes.map((s, i) => (
          <Path key={i} d={s.d} stroke={s.color} strokeWidth={s.width} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {current && (
          <Path d={current.d} stroke={current.color} strokeWidth={current.width} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        )}
      </Svg>
    </View>
  );
});
