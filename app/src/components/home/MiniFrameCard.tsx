// 홈 가로 캐러셀에 들어가는 미니 프레임 카드 (140×~187, 3:4).
//
// 웹 HomeView의 FrameCard와 같은 시각 모드: 흰 배경의 둥근 카드 +
// contain으로 들어가는 썸네일, 제목 + @닉네임, 우상단 좋아요 토글.
//
// 좋아요 토글은 옵션. showLike=false면 단순 표시 카드로 동작해
// likedSet/toggle을 모르는 호출부도 사용 가능하다.

import { Image as ExpoImage } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Radii, ThemeA } from '@/constants/theme';

const CARD_WIDTH = 140;

type Props = {
  thumbnailUri?: string | null;
  title: string;
  author?: string | null;
  liked?: boolean;
  onPress: () => void;
  onToggleLike?: () => void;
  /** 좋아요 칩 노출 여부. onToggleLike가 있어야 의미가 있다. */
  showLike?: boolean;
};

export function MiniFrameCard({
  thumbnailUri,
  title,
  author,
  liked = false,
  onPress,
  onToggleLike,
  showLike = true,
}: Props) {
  return (
    <Pressable style={styles.wrap} onPress={onPress}>
      <View style={styles.card}>
        {thumbnailUri ? (
          <ExpoImage
            source={{ uri: thumbnailUri }}
            style={styles.img}
            contentFit="contain"
            transition={120}
          />
        ) : (
          <View style={[styles.img, styles.imgEmpty]} />
        )}

        {showLike && onToggleLike && (
          <Pressable
            style={[styles.likeBtn, liked && styles.likeBtnActive]}
            onPress={(e) => {
              e.stopPropagation();
              onToggleLike();
            }}
            hitSlop={6}
            accessibilityLabel={liked ? '좋아요 해제' : '좋아요'}>
            <Icon
              name={liked ? 'heart-fill' : 'heart'}
              size={14}
              color={liked ? '#fff' : ThemeA.ink2}
            />
          </Pressable>
        )}
      </View>
      <View style={styles.meta}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {author ? (
          <Text style={styles.author} numberOfLines={1}>
            @{author}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** 카드 자리에 표시할 로딩 스켈레톤. 동일 폭/높이로 layout shift 방지. */
export function MiniFrameCardSkeleton() {
  return (
    <View style={styles.wrap}>
      <View style={[styles.card, styles.skeleton]} />
      <View style={[styles.meta, { gap: 4 }]}>
        <View style={[styles.skelLine, { width: '70%' }]} />
        <View style={[styles.skelLine, { width: '40%' }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: CARD_WIDTH,
  },
  card: {
    width: CARD_WIDTH,
    aspectRatio: 3 / 4,
    borderRadius: Radii.xxl,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
    overflow: 'hidden',
    position: 'relative',
  },
  img: { width: '100%', height: '100%' },
  imgEmpty: { backgroundColor: ThemeA.bg2 },
  likeBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: ThemeA.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  likeBtnActive: {
    backgroundColor: ThemeA.accent,
    borderColor: ThemeA.accent,
  },
  meta: {
    marginTop: 8,
    paddingHorizontal: 2,
  },
  title: { fontSize: 13, fontWeight: '900', color: ThemeA.ink },
  author: { fontSize: 11, color: ThemeA.muted, fontWeight: '700', marginTop: 2 },
  skeleton: { backgroundColor: ThemeA.bg2 },
  skelLine: {
    height: 10,
    borderRadius: 5,
    backgroundColor: ThemeA.bg2,
  },
});
