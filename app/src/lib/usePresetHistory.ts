// History-tracked preset state.
//
// Every call to `setPreset` pushes the previous value onto the undo stack
// (capped) and clears the redo stack. `undo`/`redo` shuffle the current
// preset between the two stacks.

import { useCallback, useRef, useState } from 'react';

import { Preset } from './operations';

const MAX_HISTORY = 50;

type Updater = Preset | ((prev: Preset) => Preset);

export function usePresetHistory(initial: Preset) {
  const [preset, setPresetRaw] = useState<Preset>(initial);
  const [past, setPast] = useState<Preset[]>([]);
  const [future, setFuture] = useState<Preset[]>([]);

  // Track current preset for use inside stable callbacks.
  const currentRef = useRef(preset);
  currentRef.current = preset;

  const setPreset = useCallback((updater: Updater) => {
    setPresetRaw((prev) => {
      const next = typeof updater === 'function' ? (updater as (p: Preset) => Preset)(prev) : updater;
      if (next === prev) return prev;
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
      setFuture([]);
      return next;
    });
  }, []);

  // Update without recording a history entry. Used for in-flight edits
  // (e.g. inline text typing) where many small updates should collapse
  // into a single undo step. The caller is responsible for calling
  // setPreset once at the start of the edit session to anchor history.
  const replacePreset = useCallback((updater: Updater) => {
    setPresetRaw((prev) => {
      const next = typeof updater === 'function' ? (updater as (p: Preset) => Preset)(prev) : updater;
      return next;
    });
  }, []);

  // Snapshot the current preset to the undo stack without changing state.
  // Use this to anchor the start of a batched edit session (e.g. inline
  // text typing, a drag/resize/rotate gesture) so the entire session
  // collapses into a single undo step. Deduplicates against the top of
  // the stack so back-to-back anchors with no edits between them don't
  // pile up empty entries.
  const pushHistory = useCallback(() => {
    setPast((p) => {
      if (p.length > 0 && p[p.length - 1] === currentRef.current) return p;
      return [...p.slice(-(MAX_HISTORY - 1)), currentRef.current];
    });
    setFuture([]);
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
    replacePreset,
    pushHistory,
    undo,
    redo,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
  };
}
