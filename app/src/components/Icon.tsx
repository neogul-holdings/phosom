import React from 'react';
import Svg, { Path, Circle, Rect } from 'react-native-svg';

export type IconName =
  | 'home' | 'search' | 'plus' | 'camera' | 'user'
  | 'heart' | 'heart-fill' | 'download' | 'upload' | 'share'
  | 'chevron-left' | 'chevron-right' | 'chevron-up' | 'chevron-down'
  | 'close' | 'check' | 'bookmark' | 'bookmark-fill'
  | 'grid' | 'feed' | 'text' | 'image' | 'sticker' | 'pen'
  | 'crop' | 'rotate' | 'trash' | 'layers'
  | 'flash' | 'flip' | 'timer' | 'settings' | 'more'
  | 'sparkle' | 'film' | 'square' | 'portrait' | 'landscape'
  | 'shuffle' | 'arrow-right' | 'store' | 'save' | 'cloud' | 'cloud-up'
  | 'log-out';

type Props = { name: IconName; size?: number; color?: string; stroke?: number };

export function Icon({ name, size = 22, color = '#000', stroke = 1.8 }: Props) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none' as const,
    stroke: color,
    strokeWidth: stroke,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  switch (name) {
    case 'home':
      return (
        <Svg {...common}>
          <Path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1v-9.5z" />
        </Svg>
      );
    case 'search':
      return (
        <Svg {...common}>
          <Circle cx={11} cy={11} r={7} />
          <Path d="m20 20-3.5-3.5" />
        </Svg>
      );
    case 'plus':
      return (
        <Svg {...common}>
          <Path d="M12 5v14M5 12h14" />
        </Svg>
      );
    case 'camera':
      return (
        <Svg {...common}>
          <Path d="M4 8h3l2-2h6l2 2h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
          <Circle cx={12} cy={13} r={4} />
        </Svg>
      );
    case 'user':
      return (
        <Svg {...common}>
          <Circle cx={12} cy={8} r={4} />
          <Path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
        </Svg>
      );
    case 'heart':
      return (
        <Svg {...common}>
          <Path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" />
        </Svg>
      );
    case 'heart-fill':
      return (
        <Svg {...common} fill={color}>
          <Path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" />
        </Svg>
      );
    case 'download':
      return (
        <Svg {...common}>
          <Path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14" />
        </Svg>
      );
    case 'upload':
      return (
        <Svg {...common}>
          <Path d="M12 21V9m0 0 4 4m-4-4-4 4M5 5h14" />
        </Svg>
      );
    case 'share':
      return (
        <Svg {...common}>
          <Circle cx={6} cy={12} r={2.5} />
          <Circle cx={18} cy={6} r={2.5} />
          <Circle cx={18} cy={18} r={2.5} />
          <Path d="m8 11 8-4M8 13l8 4" />
        </Svg>
      );
    case 'chevron-left':
      return (
        <Svg {...common}>
          <Path d="m15 6-6 6 6 6" />
        </Svg>
      );
    case 'chevron-right':
      return (
        <Svg {...common}>
          <Path d="m9 6 6 6-6 6" />
        </Svg>
      );
    case 'chevron-down':
      return (
        <Svg {...common}>
          <Path d="m6 9 6 6 6-6" />
        </Svg>
      );
    case 'chevron-up':
      return (
        <Svg {...common}>
          <Path d="m6 15 6-6 6 6" />
        </Svg>
      );
    case 'close':
      return (
        <Svg {...common}>
          <Path d="M6 6l12 12M18 6 6 18" />
        </Svg>
      );
    case 'check':
      return (
        <Svg {...common}>
          <Path d="m5 12 5 5 9-11" />
        </Svg>
      );
    case 'bookmark':
      return (
        <Svg {...common}>
          <Path d="M6 3h12v18l-6-4-6 4V3z" />
        </Svg>
      );
    case 'bookmark-fill':
      return (
        <Svg {...common} fill={color}>
          <Path d="M6 3h12v18l-6-4-6 4V3z" />
        </Svg>
      );
    case 'grid':
      return (
        <Svg {...common}>
          <Rect x={3} y={3} width={7} height={7} rx={1} />
          <Rect x={14} y={3} width={7} height={7} rx={1} />
          <Rect x={3} y={14} width={7} height={7} rx={1} />
          <Rect x={14} y={14} width={7} height={7} rx={1} />
        </Svg>
      );
    case 'feed':
      return (
        <Svg {...common}>
          <Rect x={4} y={4} width={16} height={7} rx={2} />
          <Rect x={4} y={13} width={16} height={7} rx={2} />
        </Svg>
      );
    case 'text':
      return (
        <Svg {...common}>
          <Path d="M5 6V5h14v1M12 5v14M9 19h6" />
        </Svg>
      );
    case 'image':
      return (
        <Svg {...common}>
          <Rect x={3} y={4} width={18} height={16} rx={2} />
          <Circle cx={9} cy={10} r={2} />
          <Path d="m4 19 5-5 4 4 3-3 4 4" />
        </Svg>
      );
    case 'sticker':
      return (
        <Svg {...common}>
          <Path d="M4 4h10l6 6v10H4z" />
          <Path d="M14 4v6h6" />
        </Svg>
      );
    case 'pen':
      return (
        <Svg {...common}>
          <Path d="m4 20 4-1 10-10-3-3L5 16l-1 4z" />
          <Path d="m14 6 3 3" />
        </Svg>
      );
    case 'crop':
      return (
        <Svg {...common}>
          <Path d="M6 2v16h16M2 6h16v16" />
        </Svg>
      );
    case 'rotate':
      return (
        <Svg {...common}>
          <Path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
          <Path d="M21 3v5h-5" />
        </Svg>
      );
    case 'trash':
      return (
        <Svg {...common}>
          <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
        </Svg>
      );
    case 'layers':
      return (
        <Svg {...common}>
          <Path d="m12 3 9 5-9 5-9-5 9-5z" />
          <Path d="m3 13 9 5 9-5M3 18l9 5 9-5" />
        </Svg>
      );
    case 'flash':
      return (
        <Svg {...common}>
          <Path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" />
        </Svg>
      );
    case 'flip':
      return (
        <Svg {...common}>
          <Path d="M12 4v16M8 8l-4 4 4 4M16 8l4 4-4 4" />
        </Svg>
      );
    case 'timer':
      return (
        <Svg {...common}>
          <Circle cx={12} cy={13} r={8} />
          <Path d="M12 9v4l3 2M9 2h6" />
        </Svg>
      );
    case 'settings':
      return (
        <Svg {...common}>
          <Circle cx={12} cy={12} r={3} />
          <Path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" />
        </Svg>
      );
    case 'more':
      return (
        <Svg {...common}>
          <Circle cx={6} cy={12} r={1.5} fill={color} />
          <Circle cx={12} cy={12} r={1.5} fill={color} />
          <Circle cx={18} cy={12} r={1.5} fill={color} />
        </Svg>
      );
    case 'sparkle':
      return (
        <Svg {...common}>
          <Path d="M12 3v6M12 15v6M3 12h6M15 12h6" />
        </Svg>
      );
    case 'film':
      return (
        <Svg {...common}>
          <Rect x={3} y={4} width={18} height={16} rx={2} />
          <Path d="M3 8h3M3 12h3M3 16h3M18 8h3M18 12h3M18 16h3M8 4v16M16 4v16" />
        </Svg>
      );
    case 'square':
      return (
        <Svg {...common}>
          <Rect x={4} y={4} width={16} height={16} rx={2} />
        </Svg>
      );
    case 'portrait':
      return (
        <Svg {...common}>
          <Rect x={6} y={3} width={12} height={18} rx={1.5} />
        </Svg>
      );
    case 'landscape':
      return (
        <Svg {...common}>
          <Rect x={3} y={6} width={18} height={12} rx={1.5} />
        </Svg>
      );
    case 'shuffle':
      return (
        <Svg {...common}>
          <Path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
        </Svg>
      );
    case 'arrow-right':
      return (
        <Svg {...common}>
          <Path d="M5 12h14m-5-5 5 5-5 5" />
        </Svg>
      );
    case 'store':
      return (
        <Svg {...common}>
          <Path d="M3 9 4 4h16l1 5M4 9h16v11H4zM9 20v-6h6v6" />
        </Svg>
      );
    case 'save':
      return (
        <Svg {...common}>
          <Path d="M4 4h14l2 2v14H4z M7 4v6h9V4 M7 20v-6h10v6" />
        </Svg>
      );
    case 'cloud':
      return (
        <Svg {...common}>
          <Path d="M7 18h11a4 4 0 0 0 .9-7.9 6 6 0 0 0-11.6-1.7A4.5 4.5 0 0 0 7 18z" />
        </Svg>
      );
    case 'cloud-up':
      return (
        <Svg {...common}>
          <Path d="M7 18h11a4 4 0 0 0 .9-7.9 6 6 0 0 0-11.6-1.7A4.5 4.5 0 0 0 7 18z" />
          <Path d="M12 13v5m0-5 -2.5 2.5M12 13l2.5 2.5" />
        </Svg>
      );
    case 'log-out':
      return (
        <Svg {...common}>
          <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <Path d="M16 17l5-5-5-5M21 12H9" />
        </Svg>
      );
    default:
      return null;
  }
}
