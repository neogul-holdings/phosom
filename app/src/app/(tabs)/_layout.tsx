import { Tabs, router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconName } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

type TabItem = {
  id: string;
  route?: string;
  icon: IconName;
  label: string;
  primary?: boolean;
};

const ITEMS: TabItem[] = [
  { id: 'index', icon: 'home', label: '홈' },
  { id: 'explore', icon: 'search', label: '탐색' },
  { id: 'create', icon: 'plus', label: '만들기', primary: true },
  { id: 'camera', icon: 'camera', label: '촬영' },
  { id: 'mypage', icon: 'user', label: '마이' },
];

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <PhosomTabBar {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="explore" />
      <Tabs.Screen name="create" />
      <Tabs.Screen name="camera" />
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
        if (it.primary) {
          return (
            <Pressable
              key={it.id}
              style={styles.fabWrap}
              onPress={() => navigation.navigate(it.id)}>
              <View style={styles.fab}>
                <Icon name={it.icon} size={26} color="#fff" stroke={2.4} />
              </View>
            </Pressable>
          );
        }
        return (
          <Pressable
            key={it.id}
            onPress={() => navigation.navigate(it.id)}
            style={styles.item}>
            <Icon
              name={it.icon}
              size={22}
              color={active ? ThemeA.ink : ThemeA.muted}
              stroke={active ? 2 : 1.7}
            />
            <Text
              style={[
                styles.label,
                { color: active ? ThemeA.ink : ThemeA.muted, fontWeight: active ? '700' : '500' },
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
  label: {
    fontSize: 10,
  },
  fabWrap: {
    flex: 1,
    alignItems: 'center',
  },
  fab: {
    width: 54,
    height: 54,
    borderRadius: Radii.lg,
    backgroundColor: ThemeA.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
    shadowColor: ThemeA.accent,
    shadowOpacity: 0.6,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
});
