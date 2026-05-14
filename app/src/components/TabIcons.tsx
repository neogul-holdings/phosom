// Bottom-nav icons styled to match the web app at phosom.me. Each icon
// renders as a multi-color filled SVG (active = cotton palette, inactive
// = neutral gray). Mirrors web/src/components/icons/CustomIcons.tsx so
// the two surfaces feel like the same product.
//
// The general Icon.tsx remains single-color stroke for everywhere else;
// only the bottom nav uses these multi-color cute variants.

import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

const ACTIVE_PINK = '#E8603C';   // cotton-pink
const ACTIVE_PEACH = '#F5A58A';  // cotton-blue
const ACTIVE_SOFT = '#FCD5C8';   // cotton-purple
const INACTIVE_FILL = '#E5E7EB';
const INACTIVE_STROKE = '#D1D5DB';

type Props = { active: boolean; size?: number };

export function HomeTabIcon({ active, size = 28 }: Props) {
  const fill = active ? ACTIVE_PINK : INACTIVE_FILL;
  const stroke = active ? ACTIVE_PINK : INACTIVE_STROKE;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3L4 9V21H20V9L12 3Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={12} cy={13} r={3} fill="white" fillOpacity={0.6} />
      <Path
        d="M9 21V12H15V21"
        stroke="white"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function SearchTabIcon({ active, size = 28 }: Props) {
  const ring = active ? ACTIVE_SOFT : INACTIVE_STROKE;
  const handle = active ? ACTIVE_PINK : INACTIVE_STROKE;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={11} cy={11} r={7} stroke={ring} strokeWidth={2} />
      <Path
        d="M20 20L16 16"
        stroke={handle}
        strokeWidth={2}
        strokeLinecap="round"
      />
      {active && <Circle cx={11} cy={11} r={3} fill={ACTIVE_SOFT} fillOpacity={0.4} />}
    </Svg>
  );
}

export function EditorTabIcon({ active, size = 28 }: Props) {
  const fill = active ? ACTIVE_PEACH : INACTIVE_FILL;
  const stroke = active ? ACTIVE_PEACH : INACTIVE_STROKE;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={3} y={3} width={18} height={18} rx={5} fill={fill} stroke={stroke} strokeWidth={2} />
      <Path d="M12 8V16M8 12H16" stroke="white" strokeWidth={2.5} strokeLinecap="round" />
    </Svg>
  );
}

export function UserTabIcon({ active, size = 28 }: Props) {
  const fill = active ? ACTIVE_SOFT : INACTIVE_FILL;
  const stroke = active ? ACTIVE_SOFT : INACTIVE_STROKE;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M20 21C20 18.2386 16.4183 16 12 16C7.58172 16 4 18.2386 4 21"
        stroke={stroke}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Circle cx={12} cy={8} r={5} fill={fill} stroke={stroke} strokeWidth={2} />
      <Path
        d="M10 7C10 7 11 6 12 6C13 6 14 7 14 7"
        stroke="white"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
    </Svg>
  );
}
