import { Tabs, router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  EditorTabIcon,
  HomeTabIcon,
  SearchTabIcon,
  UserTabIcon,
} from '@/components/TabIcons';
import { Spacing, ThemeA } from '@/constants/theme';

type TabItem = {
  id: string;
  label: string;
  Icon: React.ComponentType<{ active: boolean; size?: number }>;
};

const ITEMS: TabItem[] = [
  { id: 'index', label: '홈', Icon: HomeTabIcon },
  { id: 'explore', label: '탐색', Icon: SearchTabIcon },
  { id: 'create', label: '제작', Icon: EditorTabIcon },
  { id: 'mypage', label: '마이', Icon: UserTabIcon },
];

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <PhosomTabBar {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="explore" />
      <Tabs.Screen name="create" />
      <Tabs.Screen name="camera" options={{ href: null }} />
      <Tabs.Screen name="mypage" />
    </Tabs>
  );
}

function PhosomTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();
  const currentRoute = state.routes[state.index].name;
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {ITEMS.map(({ id, label, Icon: TabIcon }) => {
        const active = currentRoute === id;
        return (
          <Pressable
            key={id}
            onPress={() => navigation.navigate(id)}
            style={[styles.item, active && styles.itemActive]}>
            <TabIcon active={active} size={28} />
            <Text
              style={[
                styles.label,
                {
                  color: active ? ThemeA.accent : ThemeA.muted,
                  fontWeight: active ? '700' : '500',
                  opacity: active ? 1 : 0.6,
                },
              ]}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    backgroundColor: ThemeA.bg,
    borderTopWidth: 1,
    borderTopColor: ThemeA.line,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  // Active items lift slightly. Mirrors the web bottom-nav scale-110
  // affordance — the multi-color SVG carries the activation visual,
  // and a small scale on the wrapper sells the press feedback.
  itemActive: {
    transform: [{ scale: 1.05 }],
  },
  label: {
    fontSize: 10,
    letterSpacing: -0.2,
  },
});
