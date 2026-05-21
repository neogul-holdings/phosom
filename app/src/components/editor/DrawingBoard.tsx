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
type Point = { x: number; y: number };
type Size = { w: number; h: number };
type LocalPoint = { x: number; y: number; oob: boolean };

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

// Primary touch ID에 해당하는 finger의 page 좌표를 골라낸다. touches[]가
// 비어 있는 release event에서는 nativeEvent의 최상위 좌표로 fallback.
function findPrimaryTouchPage(
  e: GestureResponderEvent,
  primaryId: string,
): Point | null {
  for (const t of e.nativeEvent.touches ?? []) {
    if (t.identifier === primaryId) return { x: t.pageX, y: t.pageY };
  }
  if (e.nativeEvent.identifier === primaryId) {
    return { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
  }
  return null;
}

// page 좌표를 view 기준 local로 변환 + 캔버스 경계로 clamp + OOB 여부.
// size가 아직 측정되기 전(0,0)이면 clamp 없이 그대로 반환.
function pageToLocalClamped(page: Point, viewWin: Point, size: Size): LocalPoint {
  const rawX = page.x - viewWin.x;
  const rawY = page.y - viewWin.y;
  if (size.w <= 0 || size.h <= 0) return { x: rawX, y: rawY, oob: false };
  const oob = rawX < 0 || rawY < 0 || rawX > size.w || rawY > size.h;
  return {
    x: Math.max(0, Math.min(size.w, rawX)),
    y: Math.max(0, Math.min(size.h, rawY)),
    oob,
  };
}

// 모든 stroke의 좌표를 훑어 캔버스 경계로 clamp한 bbox를 만든다.
// stroke pad(strokeWidth/2)가 우측·하단을 넘기면 useDrawingCommit의
// crop이 PNG 범위를 벗어나 silent fail 하던 회귀가 있어 max도 clamp한다.
function computeBoundingBox(strokes: Stroke[], size: Size) {
  if (strokes.length === 0) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const stroke of strokes) {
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
  const cx = Math.max(0, minX);
  const cy = Math.max(0, minY);
  const cMaxX = size.w > 0 ? Math.min(size.w, maxX) : maxX;
  const cMaxY = size.h > 0 ? Math.min(size.h, maxY) : maxY;
  return {
    x: cx,
    y: cy,
    width: Math.max(0, cMaxX - cx),
    height: Math.max(0, cMaxY - cy),
  };
}

export const DrawingBoard = forwardRef<DrawingBoardHandle, Props>(function DrawingBoard(
  { color, strokeWidth, style },
  ref,
) {
  const viewRef = useRef<View>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [current, setCurrent] = useState<Stroke | null>(null);

  const primaryTouchIdRef = useRef<string | null>(null);
  // OOB 상태에 있다가 다시 in-bounds로 들어왔는지 추적 — M segment 시작용
  const wasOOBRef = useRef(false);
  const sizeRef = useRef<Size>({ w: 0, h: 0 });
  // view의 화면 절대 위치 (pageX/pageY를 local로 변환할 때 사용)
  const viewWinRef = useRef<Point>({ x: 0, y: 0 });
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
    getBoundingBox: () =>
      computeBoundingBox(current ? [...strokes, current] : strokes, sizeRef.current),
  }));

  const measureWindow = () => {
    viewRef.current?.measureInWindow((x, y) => {
      viewWinRef.current = { x, y };
    });
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    sizeRef.current = { w: width, h: height };
    measureWindow();
  };

  const onStart = (e: GestureResponderEvent) => {
    const id = e.nativeEvent.identifier;
    primaryTouchIdRef.current = id;
    moveCountRef.current = 0;
    oobCountRef.current = 0;
    wasOOBRef.current = false;
    measureWindow();

    const { x, y } = pageToLocalClamped(
      { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY },
      viewWinRef.current,
      sizeRef.current,
    );
    setCurrent({ d: `M${x.toFixed(1)},${y.toFixed(1)}`, color, width: strokeWidth });
  };

  const onMove = (e: GestureResponderEvent) => {
    moveCountRef.current += 1;
    const primaryId = primaryTouchIdRef.current;
    if (primaryId == null) return;
    const page = findPrimaryTouchPage(e, primaryId);
    if (!page) return; // 두 번째 finger의 이벤트 — 무시

    const { x, y, oob } = pageToLocalClamped(page, viewWinRef.current, sizeRef.current);

    if (oob) {
      oobCountRef.current += 1;
      wasOOBRef.current = true;
      return; // 캔버스 밖 — path 연장하지 않음 (pen-up)
    }

    const startNewSegment = wasOOBRef.current;
    wasOOBRef.current = false;
    setCurrent((prev) => {
      if (!prev) return prev;
      const cmd = startNewSegment
        ? `M${x.toFixed(1)},${y.toFixed(1)}`
        : `L${x.toFixed(1)},${y.toFixed(1)}`;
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
