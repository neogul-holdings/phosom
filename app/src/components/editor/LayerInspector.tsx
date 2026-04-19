import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, IconName } from '@/components/Icon';
import { Spacing, ThemeA } from '@/constants/theme';

type Props = {
  label: string;
  canCrop?: boolean;
  onCrop?: () => void;
  onReorderUp: () => void;
  onReorderDown: () => void;
  onRotate: () => void;
  onDelete: () => void;
};

export function LayerInspector({
  label,
  canCrop,
  onCrop,
  onReorderUp,
  onReorderDown,
  onRotate,
  onDelete,
}: Props) {
  return (
    <View style={styles.inspector}>
      <View style={styles.layerTag}>
        <Text style={{ fontSize: 10, fontWeight: '700', color: ThemeA.ink }}>{label}</Text>
      </View>
      <View style={{ flex: 1 }} />
      {canCrop && <InspectorBtn icon="crop" label="자르기" onPress={onCrop ?? (() => {})} />}
      <InspectorBtn icon="chevron-right" label="위로" onPress={onReorderUp} />
      <InspectorBtn icon="chevron-left" label="아래" onPress={onReorderDown} />
      <InspectorBtn icon="rotate" label="회전" onPress={onRotate} />
      <InspectorBtn icon="trash" label="삭제" onPress={onDelete} danger />
    </View>
  );
}

function InspectorBtn({
  icon,
  label,
  onPress,
  danger,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const color = danger ? ThemeA.danger : ThemeA.ink;
  return (
    <Pressable onPress={onPress} style={styles.inspectorBtn}>
      <Icon name={icon} size={18} color={color} />
      <Text style={{ fontSize: 9, color, marginTop: 2 }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  inspector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    paddingHorizontal: Spacing.four,
    backgroundColor: ThemeA.bg,
    borderTopWidth: 1,
    borderTopColor: ThemeA.line,
  },
  layerTag: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: ThemeA.bg2,
  },
  inspectorBtn: { alignItems: 'center', padding: 6, minWidth: 48 },
});
