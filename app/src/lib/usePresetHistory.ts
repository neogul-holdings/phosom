// History-tracked preset state with session-batched edits.
//
// Outside of a session, every `setPreset` call records an undo entry:
// the previous preset goes to the past stack and the future stack is
// cleared. Inside a session — bracketed by `beginSession()` /
// `endSession()` — `setPreset` calls do not push to the past; one anchor
// entry was already recorded when the session began. Callers that drive
// streaming gestures (drag/resize/rotate) or text typing wrap their
// edits in a session so the entire interaction collapses into a single
// undo step.
//
// `undo` / `redo` shuffle the current preset between the past and
// future stacks.

import { useCallback, useRef, useState } from 'react';

import { Preset } from './operations';

const MAX_HISTORY = 50;

type Updater = Preset | ((prev: Preset) => Preset);

export function usePresetHistory(initial: Preset) {
  const [preset, setPresetRaw] = useState<Preset>(initial);
  const [past, setPast] = useState<Preset[]>([]);
  const [future, setFuture] = useState<Preset[]>([]);

  // Latest preset value, kept in sync with state so worklet→runOnJS
  // callbacks (which can run between renders) can read it without
  // relying on stale closures.
  const currentRef = useRef(preset);
  currentRef.current = preset;

  // Active-session counter. Reading this synchronously inside setPreset
  // is what keeps routing decisions in lockstep with begin/end signals
  // — using state would lose the first onUpdate of a gesture, since
  // React schedules its re-render after the worklet's runOnJS chain has
  // already begun firing. A counter (rather than a bool) lets nested
  // sessions compose: an inner begin does not re-anchor.
  const sessionDepth = useRef(0);

  const setPreset = useCallback((updater: Updater) => {
    setPresetRaw((prev) => {
      const next =
        typeof updater === 'function' ? (updater as (p: Preset) => Preset)(prev) : updater;
      if (next === prev) return prev;
      if (sessionDepth.current === 0) {
        setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
        setFuture([]);
      }
      return next;
    });
  }, []);

  // Anchor a snapshot of the current preset and enter session mode.
  // Pair with endSession(). Only the outermost begin performs the
  // anchor, so nested sessions still collapse into the parent's undo
  // entry. Deduplicates against the top of the stack so a no-op
  // begin/end (e.g. tap-without-drag) does not pile up empty entries.
  const beginSession = useCallback(() => {
    if (sessionDepth.current === 0) {
      setPast((p) => {
        if (p.length > 0 && p[p.length - 1] === currentRef.current) return p;
        return [...p.slice(-(MAX_HISTORY - 1)), currentRef.current];
      });
      setFuture([]);
    }
    sessionDepth.current += 1;
  }, []);

  // Exit session mode. Idempotent at zero depth so accidental
  // double-fire (e.g. gesture onEnd + onCancel) is safe.
  const endSession = useCallback(() => {
    if (sessionDepth.current > 0) sessionDepth.current -= 1;
  }, []);

  const undo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const prev = p[p.length - 1];
      setFuture((f) => [currentRef.current, ...f].slice(0, MAX_HISTORY));
      setPresetRaw(prev);
      return p.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), currentRef.current]);
      setPresetRaw(next);
      return f.slice(1);
    });
  }, []);

  return {
    preset,
    setPreset,
    beginSession,
    endSession,
    undo,
    redo,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
  };
}
