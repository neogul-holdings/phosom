import { Dispatch, SetStateAction, useCallback } from 'react';

import { Operation, Preset } from '@/lib/operations';

/** Shared preset-operation mutators used throughout the editor screen. */
export function useOpMutations(setPreset: Dispatch<SetStateAction<Preset>>) {
  const updateOp = useCallback((id: string, patch: Partial<Operation>) => {
    setPreset((prev) => ({
      ...prev,
      operations: prev.operations.map((o) =>
        o.id === id ? ({ ...o, ...patch } as Operation) : o,
      ),
    }));
  }, [setPreset]);

  const deleteOp = useCallback((id: string) => {
    setPreset((prev) => ({
      ...prev,
      operations: prev.operations.filter((o) => o.id !== id),
    }));
  }, [setPreset]);

  const addOp = useCallback((op: Operation) => {
    setPreset((prev) => ({ ...prev, operations: [...prev.operations, op] }));
  }, [setPreset]);

  const reorderOp = useCallback((id: string, dir: 'up' | 'down') => {
    setPreset((prev) => {
      const ops = [...prev.operations];
      const idx = ops.findIndex((o) => o.id === id);
      if (idx < 0) return prev;
      const swapIdx = dir === 'up' ? idx + 1 : idx - 1;
      if (swapIdx < 1 || swapIdx >= ops.length) return prev;
      [ops[idx], ops[swapIdx]] = [ops[swapIdx], ops[idx]];
      return { ...prev, operations: ops };
    });
  }, [setPreset]);

  const setBg = useCallback((color: string) => {
    setPreset((prev) => ({
      ...prev,
      operations: prev.operations.map((o) =>
        o.op === 'createCanvas' ? { ...o, background: color } : o,
      ),
    }));
  }, [setPreset]);

  return { updateOp, deleteOp, addOp, reorderOp, setBg };
}
