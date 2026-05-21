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
//
// Optional `onCommit` callback fires once per "do" — i.e. once for each
// new past-stack entry, plus once when a session ends with the final
// settled state. Consumers use this to drive autosaves / drafts.

import { useCallback, useEffect, useRef, useState } from 'react';

import { Preset } from './operations';

const MAX_HISTORY = 50;

type Updater = Preset | ((prev: Preset) => Preset);

type Options = {
  /**
   * Invoked with the latest preset every time a new history entry is
   * committed (out-of-session setPreset) or a session settles back to
   * depth zero. Not called during in-session intermediate updates.
   */
  onCommit?: (preset: Preset) => void;
};

export function usePresetHistory(initial: Preset, options?: Options) {
  const [preset, setPresetRaw] = useState<Preset>(initial);
  const [past, setPast] = useState<Preset[]>([]);
  const [future, setFuture] = useState<Preset[]>([]);
  // Bumped after every committed do so a useEffect can fire onCommit
  // with the up-to-date preset, regardless of whether the commit came
  // from a setPreset value change or from an endSession with no
  // accompanying preset diff. Reading this in deps keeps the effect
  // synced even when preset reference itself didn't move.
  const [commitTick, setCommitTick] = useState(0);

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

  // onCommit kept in a ref so we don't have to memoize it at the call
  // site; the effect below pulls the latest each time it fires.
  const onCommitRef = useRef(options?.onCommit);
  onCommitRef.current = options?.onCommit;

  const setPreset = useCallback((updater: Updater) => {
    setPresetRaw((prev) => {
      const next =
        typeof updater === 'function' ? (updater as (p: Preset) => Preset)(prev) : updater;
      if (next === prev) return prev;
      if (sessionDepth.current === 0) {
        setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
        setFuture([]);
        setCommitTick((t) => t + 1);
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
  // double-fire (e.g. gesture onEnd + onCancel) is safe. When the depth
  // drops back to zero we mark the do as committed so onCommit fires
  // with the post-gesture state.
  const endSession = useCallback(() => {
    if (sessionDepth.current > 0) {
      sessionDepth.current -= 1;
      if (sessionDepth.current === 0) {
        setCommitTick((t) => t + 1);
      }
    }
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

  // Fire onCommit AFTER React has committed the new preset to state, so
  // currentRef reflects the post-do value. The initial mount is skipped
  // because commitTick starts at 0; the first real do bumps it to 1 and
  // the effect runs with that tick.
  useEffect(() => {
    if (commitTick === 0) return;
    onCommitRef.current?.(currentRef.current);
  }, [commitTick]);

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
