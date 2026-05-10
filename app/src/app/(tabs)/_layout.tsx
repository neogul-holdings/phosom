import { Tabs, router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconName } from '@/components/Icon';
import { Spacing, ThemeA } from '@/constants/theme';

type TabItem = { id: string; icon: IconName; label: string };

const ITEMS: TabItem[] = [
  { id: 'index', icon: 'home', label: '홈' },
  { id: 'explore', icon: 'search', label: '탐색' },
  { id: 'create', icon: 'film', label: '제작' },
  { id: 'mypage', icon: 'user', label: '마이' },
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
      {ITEMS.map((it) => {
        const active = currentRoute === it.id;
        return (
          <Pressable
            key={it.id}
            onPress={() => navigation.navigate(it.id)}
            style={styles.item}>
            <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
              <Icon
                name={it.icon}
                size={22}
                color={active ? ThemeA.accent : ThemeA.muted}
                stroke={active ? 2.2 : 1.7}
              />
            </View>
            <Text
              style={[
                styles.label,
                {
                  color: active ? ThemeA.accent : ThemeA.muted,
                  fontWeight: active ? '700' : '500',
                },
              ]}>
              {it.label}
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
    gap: 3,
    paddingVertical: 6,
  },
  // Coral halo behind the active tab's icon. Mirrors the web app's
  // bottom-nav active state — soft pink fill with the colored icon
  // floating on top.
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: ThemeA.bg2,
  },
  label: {
    fontSize: 10,
  },
});
