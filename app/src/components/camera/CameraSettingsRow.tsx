import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, IconName } from '@/components/Icon';

type TimerValue = 0 | 3 | 5 | 10;
type FlashValue = 'off' | 'auto' | 'on';

type Props = {
  timer: TimerValue;
  flash: FlashValue;
  onChangeTimer: (next: TimerValue) => void;
  onChangeFlash: (next: FlashValue) => void;
};

export function CameraSettingsRow({ timer, flash, onChangeTimer, onChangeFlash }: Props) {
  return (
    <View style={styles.row}>
      <Setting
        icon="timer"
        label={timer === 0 ? 'Off' : `${timer}s`}
        active={timer !== 0}
        onPress={() =>
          onChangeTimer(timer === 0 ? 3 : timer === 3 ? 5 : timer === 5 ? 10 : 0)
        }
      />
      <Setting
        icon="flash"
        label={flash === 'off' ? 'Off' : flash === 'auto' ? 'Auto' : 'On'}
        active={flash !== 'off'}
        onPress={() =>
          onChangeFlash(flash === 'off' ? 'auto' : flash === 'auto' ? 'on' : 'off')
        }
      />
    </View>
  );
}

function Setting({
  icon,
  label,
  active,
  onPress,
}: {
  icon: IconName;
  label: string;
  active?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={{ alignItems: 'center', gap: 4, opacity: active ? 1 : 0.55, paddingHorizontal: 4 }}
      hitSlop={8}>
      <Icon name={icon} size={18} color="#fff" />
      <Text style={{ fontSize: 10, color: '#fff', fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
    paddingVertical: 8,
  },
});
