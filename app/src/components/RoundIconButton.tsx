import React from 'react';
import { Pressable, StyleSheet, ViewStyle } from 'react-native';

import { Icon, IconName } from '@/components/Icon';
import { ThemeA } from '@/constants/theme';

type Variant = 'card' | 'overlay';

type Props = {
  icon: IconName;
  onPress?: () => void;
  accessibilityLabel?: string;
  disabled?: boolean;
  /**
   * `card` (default) — light theme button used on app surfaces.
   * `overlay`        — translucent button used over photos / camera UI.
   */
  variant?: Variant;
  /** Override icon color when the variant default doesn't fit. */
  color?: string;
  size?: number;
  iconSize?: number;
  style?: ViewStyle | ViewStyle[];
};

export function RoundIconButton({
  icon,
  onPress,
  accessibilityLabel,
  disabled,
  variant = 'card',
  color,
  size = 38,
  iconSize,
  style,
}: Props) {
  const containerStyle =
    variant === 'overlay' ? styles.overlay : styles.card;
  const iconColor = color ?? (variant === 'overlay' ? '#fff' : ThemeA.ink);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[
        containerStyle,
        { width: size, height: size, borderRadius: size / 2 },
        style as ViewStyle,
      ]}>
      <Icon name={icon} size={iconSize ?? Math.round(size * 0.47)} color={iconColor} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
