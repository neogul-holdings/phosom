import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Tool } from '@/components/editor/editorConstants';
import { Icon, IconName } from '@/components/Icon';
import { ThemeA } from '@/constants/theme';

type Item = { id: Tool; icon: IconName; label: string };

const ITEMS: Item[] = [
  { id: 'photo', icon: 'image', label: '이미지' },
  { id: 'camera', icon: 'camera', label: '카메라' },
  { id: 'text', icon: 'text', label: '텍스트' },
  { id: 'sticker', icon: 'sticker', label: '스티커' },
  { id: 'draw', icon: 'pen', label: '그리기' },
  { id: 'bg', icon: 'layers', label: '배경' },
];

type Props = {
  tool: Tool;
  onSelect: (t: Tool) => void;
  bottomInset: number;
};

export function ToolRail({ tool, onSelect, bottomInset }: Props) {
  return (
    <View style={[styles.rail, { paddingBottom: bottomInset }]}>
      {ITEMS.map((t) => {
        const active = tool === t.id;
        return (
          <Pressable key={t.id} onPress={() => onSelect(t.id)} style={styles.btn}>
            <Icon
              name={t.icon}
              size={22}
              color={active ? ThemeA.accent : ThemeA.ink2}
            />
            <Text
              style={{
                fontSize: 10,
                fontWeight: active ? '700' : '500',
                color: active ? ThemeA.accent : ThemeA.ink2,
              }}>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    backgroundColor: ThemeA.bg,
    paddingHorizontal: 8,
    paddingTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: ThemeA.line,
  },
  btn: { alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6 },
});
