// Selection + inline text-edit lifecycle for the editor screen.
//
// EditorBody used to own selectedId, editingId, enterTextEdit,
// exitTextEdit, addOpAndSelect, and deleteOpAndClear directly. They all
// hinge on the same two pieces of state, so consolidating them keeps
// the route component view-only and makes the undo-session boundary
// (begin/end around the inline text edit) auditable in one place.
//
// IMPORTANT: exitTextEdit drops the in-flight drawText op when its text
// is empty. Without this, a user who taps text → opens keyboard → taps
// elsewhere is left with an invisible empty element clogging the canvas
// and the undo stack.

import { useCallback, useState } from 'react';

import { Operation, Preset } from '@/lib/operations';

type Args = {
  /** Current preset.operations — read inside exitTextEdit to detect a
      drawText op whose text was never filled in. */
  operations: Preset['operations'];
  /** History session boundaries. The inline text edit batches every
      keystroke and panel tweak into a single undo entry by opening a
      session on enter and closing it on exit. */
  beginSession: () => void;
  endSession: () => void;
  /** Op writers — selection state isn't useful without these to add/
      remove the ops it points at. */
  addOp: (op: Operation) => void;
  deleteOp: (id: string) => void;
};

export type EditorSelection = {
  selectedId: string | null;
  editingId: string | null;
  /** Replace the selection with `id` (or clear when null). */
  setSelectedId: (id: string | null) => void;
  /** Open inline text-edit on the given drawText op. */
  enterTextEdit: (id: string) => void;
  /** Close any open inline text-edit, dropping its op if empty. */
  exitTextEdit: () => void;
  /** Add an op and immediately select it (common path for tool inserts). */
  addOpAndSelect: (op: Operation) => void;
  /** Delete an op and clear the selection. */
  deleteOpAndClear: (id: string) => void;
};

export function useEditorSelection({
  operations,
  beginSession,
  endSession,
  addOp,
  deleteOp,
}: Args): EditorSelection {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const enterTextEdit = useCallback(
    (id: string) => {
      beginSession();
      setEditingId(id);
    },
    [beginSession],
  );

  const exitTextEdit = useCallback(() => {
    if (!editingId) return;
    const op = operations.find((o) => o.id === editingId);
    if (op?.op === 'drawText' && !op.text.trim()) {
      deleteOp(editingId);
      setSelectedId((prev) => (prev === editingId ? null : prev));
    }
    endSession();
    setEditingId(null);
  }, [editingId, operations, deleteOp, endSession]);

  const addOpAndSelect = useCallback(
    (op: Operation) => {
      addOp(op);
      setSelectedId(op.id);
    },
    [addOp],
  );

  const deleteOpAndClear = useCallback(
    (id: string) => {
      deleteOp(id);
      setSelectedId(null);
    },
    [deleteOp],
  );

  return {
    selectedId,
    editingId,
    setSelectedId,
    enterTextEdit,
    exitTextEdit,
    addOpAndSelect,
    deleteOpAndClear,
  };
}
