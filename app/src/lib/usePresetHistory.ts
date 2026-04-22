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
    undo,
    redo,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
  };
}
