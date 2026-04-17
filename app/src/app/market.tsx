import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MarketItem, MockAPI } from '@/api/mockApi';
import { Icon } from '@/components/Icon';
import { PhotoPlaceholder } from '@/components/PhotoPlaceholder';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

export default function MarketScreen() {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<MarketItem[]>([]);
  const [owned, setOwned] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    MockAPI.getMarket().then(setItems);
  }, []);

  const purchase = async (item: MarketItem) => {
    if (owned[item.id] || busy) return;
    setBusy(item.id);
    try {
      await MockAPI.purchase(item.id);
      setOwned((o) => ({ ...o, [item.id]: true }));
      Alert.alert('구매 완료', `${item.title}이(가) 내 프레임에 추가되었어요.`);
    } finally {
      setBusy(null);
    }
  };

  const featured = items.find((i) => i.featured);
  const rest = items.filter((i) => i !== featured);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: ThemeA.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 4, paddingBottom: Spacing.eight }}
      showsVerticalScrollIndicator={false}>
      <View style={styles.topBar}>
        <Pressable style={styles.iconBtn} onPress={() => router.back()}>
          <Icon name="chevron-left" size={20} color={ThemeA.ink} />
        </Pressable>
        <Text style={styles.topTitle}>마켓</Text>
        <View style={styles.iconBtn}>
          <Icon name="search" size={18} color={ThemeA.ink} />
        </View>
      </View>

      <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
        <Text style={styles.h1}>아티스트 프레임</Text>
        <Text style={styles.sub}>에디터가 엄선한 프레임을 만나보세요</Text>
      </View>

      {featured && (
        <View style={{ paddingHorizontal: Spacing.five, marginBottom: Spacing.six }}>
          <Pressable onPress={() => purchase(featured)} style={styles.heroCard}>
            <PhotoPlaceholder w="100%" h={260} tone={featured.tone} radius={Radii.xxl} />
            <View style={styles.heroOverlay}>
              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeText}>{featured.badge ?? 'FEATURED'}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                <View>
                  <Text style={styles.heroTitle}>{featured.title}</Text>
                  <Text style={styles.heroAuthor}>by {featured.author}</Text>
                </View>
                <View style={styles.buyChip}>
                  <Text style={styles.buyChipText}>
                    {owned[featured.id] ? '보유중' : `₩${featured.price.toLocaleString()} 구매`}
                  </Text>
                </View>
              </View>
            </View>
          </Pressable>
        </View>
      )}

      <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.three }}>
        <Text style={styles.sectionTitle}>인기 프레임</Text>
      </View>

      <View style={{ paddingHorizontal: Spacing.five, flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {rest.map((item) => (
          <View key={item.id} style={styles.card}>
            <PhotoPlaceholder w="100%" h={180} tone={item.tone} radius={0} label={item.layout} />
            <View style={{ padding: 10, gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                {item.badge && (
                  <View style={styles.badgeChip}>
                    <Text style={styles.badgeChipText}>{item.badge}</Text>
                  </View>
                )}
              </View>
              <Text style={styles.cardAuthor}>{item.author}</Text>
              <Pressable
                onPress={() => purchase(item)}
                disabled={owned[item.id] || busy === item.id}
                style={[
                  styles.buyBtn,
                  {
                    backgroundColor: owned[item.id] ? ThemeA.sage : ThemeA.ink,
                    opacity: busy === item.id ? 0.5 : 1,
                  },
                ]}>
                <Text style={styles.buyBtnText}>
                  {owned[item.id]
                    ? '보유중'
                    : busy === item.id
                      ? '구매 중…'
                      : `₩${item.price.toLocaleString()}`}
                </Text>
              </Pressable>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: ThemeA.ink },
  h1: { fontSize: 22, fontWeight: '700', color: ThemeA.ink, letterSpacing: -0.5, marginBottom: 4 },
  sub: { fontSize: 13, color: ThemeA.ink2 },
  heroCard: {
    borderRadius: Radii.xxl,
    overflow: 'hidden',
    backgroundColor: ThemeA.card,
    position: 'relative',
  },
  heroOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
    gap: 10,
  },
  heroBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  heroBadgeText: { fontSize: 10, fontWeight: '700', color: ThemeA.accent },
  heroTitle: { fontSize: 22, fontWeight: '700', color: '#fff', letterSpacing: -0.5 },
  heroAuthor: { fontSize: 12, color: 'rgba(255,255,255,0.9)', marginTop: 2 },
  buyChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#fff',
  },
  buyChipText: { fontSize: 12, fontWeight: '700', color: ThemeA.ink },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: ThemeA.ink },
  card: {
    width: '48.5%',
    backgroundColor: ThemeA.card,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  cardTitle: { fontSize: 13, fontWeight: '700', color: ThemeA.ink, flex: 1 },
  cardAuthor: { fontSize: 11, color: ThemeA.ink2 },
  badgeChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: ThemeA.accent,
  },
  badgeChipText: { fontSize: 9, fontWeight: '700', color: '#fff' },
  buyBtn: {
    marginTop: 6,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  buyBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
});
