// Overlay drawing surface. Captures strokes into an SVG inside a View that
// view-shot can grab as a PNG. When the user commits, it returns the image
// URI so the editor can add it as a drawImage op with kind='drawing'.
//
// Touch handling rules (each addresses a logcat-confirmed regression)
// ------------------------------------------------------------------
// 1) Primary touch lock — Grant 시점의 finger identifier만 한 stroke에 사용.
//    두 번째 finger의 이벤트는 무시. RNGH 캔버스 pan과 같은 surface에서
//    함께 트래킹되기 때문에 보조 접촉(palm 등)이 들어오면 PanResponder가
//    그 finger 좌표를 보고하면서 stroke가 화면 끝으로 튀는 회귀가 있었다.
//
// 2) pageX/pageY 기반 local 좌표 — `nativeEvent.locationX/Y`는 Android
//    native가 finger가 view 밖으로 나가면 자기가 0~size 범위로 clamp해서
//    보내준다. 그 결과 finger가 위로 나가면 y≈0로, 다시 안으로 들어오면
//    실제 좌표로 점프해서 stroke가 가장자리에서 직선으로 튀는 회귀가
//    있었다. page 좌표는 native가 clamp하지 않으므로 우리가 OOB를
//    정확히 알 수 있고, view 윈도우 위치를 빼서 local로 변환한다.
//
// 3) OOB pen-up — finger가 캔버스 밖에 있는 동안에는 path를 연장하지 않고
//    재진입 시 `M`(moveto)로 끊는다. 펜을 들었다 놓은 효과.
//
// 4) onResponderTerminationRequest=false — RNGH 캔버스 pan/pinch가 stroke
//    도중에 responder를 뺏어가지 않도록 거부.

import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import {
  GestureResponderEvent,
  LayoutChangeEvent,
  StyleSheet,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';

type Stroke = { d: string; color: string; width: number };

export type DrawingBoardHandle = {
  captureAsPng: () => Promise<string>;
  clear: () => void;
  hasStrokes: () => boolean;
  /** Bounding box of all strokes in display pixels, padded by stroke radius,
      clamped to canvas bounds so crop never reads past PNG edges. */
  getBoundingBox: () => { x: number; y: number; width: number; height: number } | null;
};

type Props = {
  color: string;
  strokeWidth: number;
  style?: any;
};

type TouchPoint = {
  identifier: number | string;
  pageX: number;
  pageY: number;
};

export const DrawingBoard = forwardRef<DrawingBoardHandle, Props>(function DrawingBoard(
  { color, strokeWidth, style },
  ref,
) {
  const viewRef = useRef<View>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [current, setCurrent] = useState<Stroke | null>(null);

  const primaryTouchIdRef = useRef<number | string | null>(null);
  // OOB 상태에 있다가 다시 in-bounds로 들어왔는지 추적 — M segment 시작용
  const wasOOBRef = useRef(false);
  const sizeRef = useRef({ w: 0, h: 0 });
  // view의 화면 절대 위치 (pageX/pageY를 local로 변환할 때 사용)
  const viewPageRef = useRef({ x: 0, y: 0 });
  // stroke 통계 (release/terminate 한 줄에 요약)
  const moveCountRef = useRef(0);
  const oobCountRef = useRef(0);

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
    getBoundingBox: () => {
      const all = current ? [...strokes, current] : strokes;
      if (all.length === 0) return null;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const stroke of all) {
        const nums = (stroke.d.match(/-?[\d.]+/g) ?? []).map(Number);
        const pad = stroke.width / 2;
        for (let i = 0; i + 1 < nums.length; i += 2) {
          minX = Math.min(minX, nums[i] - pad);
          minY = Math.min(minY, nums[i + 1] - pad);
          maxX = Math.max(maxX, nums[i] + pad);
          maxY = Math.max(maxY, nums[i + 1] + pad);
        }
      }
      if (!isFinite(minX)) return null;
      // 캔버스 경계로 clamp. stroke pad(=strokeWidth/2)가 우측/하단을
      // 살짝 넘기면 useDrawingCommit의 crop이 PNG 범위를 벗어나
      // ImageManipulator가 조용히 실패하던 회귀가 있었다.
      const sizeW = sizeRef.current.w;
      const sizeH = sizeRef.current.h;
      const cx = Math.max(0, minX);
      const cy = Math.max(0, minY);
      const cMaxX = sizeW > 0 ? Math.min(sizeW, maxX) : maxX;
      const cMaxY = sizeH > 0 ? Math.min(sizeH, maxY) : maxY;
      return {
        x: cx,
        y: cy,
        width: Math.max(0, cMaxX - cx),
        height: Math.max(0, cMaxY - cy),
      };
    },
  }));

  const measureWindow = () => {
    viewRef.current?.measureInWindow((x, y) => {
      viewPageRef.current = { x, y };
    });
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    sizeRef.current = { w: width, h: height };
    measureWindow();
  };

  const resolvePrimary = (e: GestureResponderEvent): TouchPoint | null => {
    const id = primaryTouchIdRef.current;
    if (id == null) return null;
    const touches = (e.nativeEvent.touches ?? []) as unknown as TouchPoint[];
    for (const t of touches) {
      if (t.identifier === id) return t;
    }
    // touches 비었지만 마지막 event가 primary면 그 좌표 사용 (release 등)
    if ((e.nativeEvent as any).identifier === id) {
      const ne = e.nativeEvent as any;
      return { identifier: id, pageX: ne.pageX, pageY: ne.pageY };
    }
    return null;
  };

  // page 좌표를 우리 view 기준 local로 변환. clamp 결과와 OOB 여부도 함께.
  const toLocalClamped = (pageX: number, pageY: number) => {
    const rawX = pageX - viewPageRef.current.x;
    const rawY = pageY - viewPageRef.current.y;
    const { w, h } = sizeRef.current;
    const oob =
      w > 0 && h > 0 && (rawX < 0 || rawY < 0 || rawX > w || rawY > h);
    const cx = w > 0 ? Math.max(0, Math.min(w, rawX)) : rawX;
    const cy = h > 0 ? Math.max(0, Math.min(h, rawY)) : rawY;
    return { x: cx, y: cy, oob };
  };

  const onStart = (e: GestureResponderEvent) => {
    const ne = e.nativeEvent as any;
    const id = ne.identifier ?? 'unknown';
    primaryTouchIdRef.current = id;
    moveCountRef.current = 0;
    oobCountRef.current = 0;
    wasOOBRef.current = false;
    measureWindow();

    const { x, y } = toLocalClamped(ne.pageX, ne.pageY);
    setCurrent({ d: `M${x.toFixed(1)},${y.toFixed(1)}`, color, width: strokeWidth });
  };

  const onMove = (e: GestureResponderEvent) => {
    moveCountRef.current += 1;
    const primary = resolvePrimary(e);
    if (!primary) return; // 두 번째 finger의 이벤트 — 무시

    const { x, y, oob } = toLocalClamped(primary.pageX, primary.pageY);

    if (oob) {
      oobCountRef.current += 1;
      wasOOBRef.current = true;
      return; // 캔버스 밖 — path 연장하지 않음 (pen-up)
    }

    const startNewSegment = wasOOBRef.current;
    wasOOBRef.current = false;
    setCurrent((prev) => {
      if (!prev) return prev;
      const cmd = startNewSegment ? `M${x.toFixed(1)},${y.toFixed(1)}` : `L${x.toFixed(1)},${y.toFixed(1)}`;
      return { ...prev, d: `${prev.d} ${cmd}` };
    });
  };

  const onEnd = (reason: 'release' | 'terminate') => {
    console.log(
      `[phosom:editor] draw end reason=${reason} moves=${moveCountRef.current} oob=${oobCountRef.current}`,
    );
    if (current) setStrokes((s) => [...s, current]);
    setCurrent(null);
    primaryTouchIdRef.current = null;
    wasOOBRef.current = false;
  };

  return (
    <View
      ref={viewRef}
      collapsable={false}
      onLayout={onLayout}
      style={[{ backgroundColor: 'transparent' }, style]}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderReject={() => console.warn('[phosom:editor] draw responder rejected')}
      onResponderTerminationRequest={() => false}
      onResponderGrant={onStart}
      onResponderMove={onMove}
      onResponderRelease={() => onEnd('release')}
      onResponderTerminate={() => onEnd('terminate')}>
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
