// Standalone state for the draw tool's color/size pickers. Exists as
// its own hook so the editor screen can stop juggling unrelated tool
// state in one component.

import { useState } from 'react';

import { DRAW_COLORS, DRAW_SIZES } from '@/components/editor/editorConstants';

export function useDrawToolState() {
  const [drawColor, setDrawColor] = useState(DRAW_COLORS[0]);
  const [drawSize, setDrawSize] = useState(DRAW_SIZES[1]);
  return { drawColor, drawSize, setDrawColor, setDrawSize };
}
