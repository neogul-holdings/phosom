// 그리드 6곳(마이페이지 4탭 + 탐색 2탭)을 단일 카드 컴포넌트로 통일하기
// 위한 시각 표현 레이어. 도메인(frame/asset/photo)을 모른다 — 호출처가
// thumbnailUri / label / 배지 / 콜백을 직접 props로 매핑한다.
//
// 도메인 어댑터를 만들지 않는 이유
// --------------------------------
// FrameCard({frame, mode})·AssetCard({asset, mode}) 같은 어댑터를 두면
// 카드가 도메인을 알게 되어 prop이 폭발하고("...mine"·"...liked"·...),
// 새 화면이 추가될 때마다 어댑터에 case가 늘어난다. 그 결합을 끊기 위해
// 카드는 표현만, 매핑은 호출처가 책임진다.
//
// 6 사용처 검증 매트릭스 (PR-2~PR-6 마이그레이션 시 참조)
// ──────────────────────────────────────────────────────────
// 화면         aspectRatio   height   contentFit  variant   label.position  topRight
// 마이 프레임   3/4           —        cover       overlay   overlay         —
// 마이 스티커   1             —        contain     overlay   overlay         PRIVATE 뱃지
// 마이 사진     3/4           —        cover       overlay   overlay(조건부) CloudBadge
// 마이 좋아요   3/4           —        cover       overlay   overlay         —
// 탐색 프레임   —             170/280  cover       card      below           —
// 탐색 스티커   1             —        contain     card      below           —
//
// variant 'overlay': 배경 bg2, 라벨이 이미지 위에 반투명 오버레이 (현재 GridTile).
// variant 'card':    배경 card + border, 라벨이 이미지 아래 padding 영역 (현재 ExploreGridCard).
//
// 도입처는 후속 PR에서 점진적으로 마이그레이션한다 — 이 파일은 컴포넌트
// 신설 + 매트릭스 정의만 책임진다.

import { Image as ExpoImage } from 'expo-image';
import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon } from '@/components/Icon';
import { Radii, ThemeA } from '@/constants/theme';

const TAG = '[phosom:media]';

export type MediaCardVariant = 'overlay' | 'card';

export type MediaCardLabel = {
  title: string;
  subtitle?: string;
};

/**
 * 썸네일 소스. 다음 세 형태를 받는다:
 *   - `string`: 외부 URI (http/file/data). expo-image가 `{ uri }` 로 자동 변환.
 *   - `{ uri: string }`: 명시적 URI 객체. 탐색 그리드의 FrameSummary.thumbnail 호환.
 *   - `number`: `require(...)` 모듈 ID. 번들된 에디터 픽 등 호환.
 */
export type MediaCardThumbnail = string | number | { uri: string };

export type MediaCardProps = {
  /** 썸네일 소스. 미지정 시 fallback이 렌더링됨. */
  thumbnail?: MediaCardThumbnail;
  /**
   * 썸네일 영역 비율. 마이페이지 4탭은 3/4(프레임 계열) 또는 1(스티커),
   * 탐색 스티커는 1을 쓴다. 탐색 프레임은 비율 대신 `height`로 직접
   * 픽셀을 지정한다(masonry tall=280 / normal=170).
   */
  aspectRatio?: number;
  /**
   * 비율 대신 고정 픽셀 높이. `aspectRatio`와 동시에 지정되면 height가
   * 우선한다. 탐색 프레임의 가변 높이 카드 전용 경로.
   */
  height?: number;
  /** 이미지 채움 모드. 투명 PNG 스티커는 'contain', 사진/프레임은 'cover'. */
  contentFit?: 'cover' | 'contain';
  /** 썸네일이 없을 때 렌더링할 노드. 호출처가 PhotoPlaceholder, Icon 등 자유롭게 주입. */
  fallback?: ReactNode;
  /**
   * 카드 변종.
   *   - 'overlay': 배경 bg2, 라벨을 하단 반투명 오버레이로 표시. GridTile 호환.
   *   - 'card':    배경 card + 1px border, 라벨을 이미지 아래 padding 영역에 표시. ExploreGridCard 호환.
   */
  variant?: MediaCardVariant;
  /**
   * 라벨. 미지정 또는 title이 빈 문자열이면 라벨 영역 자체가 숨겨진다
   * (마이 사진의 presetName이 비어있는 경우 호환).
   */
  label?: MediaCardLabel;
  /** 우상단 배지 슬롯. visibility / backup 등 호출처가 자유롭게 주입. */
  topRight?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  /** 접근성 라벨. 기본값은 label.title. */
  accessibilityLabel?: string;
  /**
   * 외부 레이아웃 스타일(예: 그리드 슬롯 너비). MediaCard 본체는 너비를
   * `100%`로 두고 슬롯 폭은 호출처(부모 그리드)가 결정한다 — 6 사용처가
   * 31% 3열 / 50% 2열 / 자체 분배 등 서로 다른 컨테이너 안에서 살기
   * 때문이다.
   */
  style?: StyleProp<ViewStyle>;
};

const DEFAULT_VARIANT: MediaCardVariant = 'overlay';
const DEFAULT_CONTENT_FIT: 'cover' | 'contain' = 'cover';

export function MediaCard({
  thumbnail,
  aspectRatio,
  height,
  contentFit = DEFAULT_CONTENT_FIT,
  fallback,
  variant = DEFAULT_VARIANT,
  label,
  topRight,
  onPress,
  onLongPress,
  accessibilityLabel,
  style,
}: MediaCardProps) {
  const showLabel = !!label && label.title.length > 0;
  const containerStyle = variant === 'card' ? styles.cardContainer : styles.overlayContainer;
  const thumbnailStyle = computeThumbnailStyle({ aspectRatio, height });

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={[styles.base, containerStyle, style]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label?.title}>
      <View style={thumbnailStyle}>
        {thumbnail !== undefined ? (
          <ExpoImage
            source={typeof thumbnail === 'string' ? { uri: thumbnail } : thumbnail}
            style={styles.image}
            contentFit={contentFit}
          />
        ) : fallback ? (
          fallback
        ) : (
          <View style={styles.fallbackIcon}>
            <Icon name="image" size={24} color={ThemeA.muted} />
          </View>
        )}
        {topRight ? <View style={styles.topRight}>{topRight}</View> : null}
        {variant === 'overlay' && showLabel ? (
          <View style={styles.overlayLabel}>
            <Text style={styles.overlayLabelText} numberOfLines={1}>
              {label!.title}
            </Text>
            {label!.subtitle ? (
              <Text style={styles.overlayLabelSubtitle} numberOfLines={1}>
                {label!.subtitle}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
      {variant === 'card' && showLabel ? (
        <View style={styles.belowLabel}>
          <Text style={styles.belowLabelTitle} numberOfLines={1}>
            {label!.title}
          </Text>
          {label!.subtitle ? (
            <Text style={styles.belowLabelSubtitle} numberOfLines={1}>
              {label!.subtitle}
            </Text>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

function computeThumbnailStyle({
  aspectRatio,
  height,
}: {
  aspectRatio?: number;
  height?: number;
}) {
  if (height !== undefined) {
    return { width: '100%' as const, height };
  }
  if (aspectRatio !== undefined) {
    return { width: '100%' as const, aspectRatio };
  }
  // 둘 다 미지정이면 부모가 결정하도록 비워둔다 (드물게 사용될 듯).
  return { width: '100%' as const };
}

// 매트릭스 검증을 코드로 표현: 6 사용처가 위 props 시그니처로 표현
// 가능한지를 type-level로 확인하는 sample. 도입처 마이그레이션 PR이
// 끝나면 이 sample 객체들은 제거된다.
export const __SAMPLE_USAGES__: Record<string, MediaCardProps> = {
  myFrames: {
    thumbnail: 'https://cdn.example/thumb.png',
    aspectRatio: 3 / 4,
    variant: 'overlay',
    label: { title: '여행 프레임' },
  },
  myStickers: {
    thumbnail: 'https://cdn.example/sticker.png',
    aspectRatio: 1,
    contentFit: 'contain',
    variant: 'overlay',
    label: { title: '하트 스티커' },
    topRight: null, // PRIVATE 뱃지가 들어갈 자리 (호출처가 visibility로 결정)
  },
  myPhotos: {
    thumbnail: 'file:///data/.../photo.jpg',
    aspectRatio: 3 / 4,
    variant: 'overlay',
    label: { title: '폴라로이드' }, // presetName이 없으면 label 자체 omit
    topRight: null, // CloudBadge가 들어갈 자리 (호출처가 serverId로 결정)
  },
  myLiked: {
    thumbnail: 'https://cdn.example/liked.png',
    aspectRatio: 3 / 4,
    variant: 'overlay',
    label: { title: '좋아요한 프레임' },
  },
  exploreFrame: {
    thumbnail: { uri: 'https://cdn.example/explore.png' },
    height: 280, // tall ? 280 : 170
    variant: 'card',
    label: { title: '인기 프레임', subtitle: '작성자' },
  },
  exploreSticker: {
    thumbnail: { uri: 'https://cdn.example/explore-sticker.png' },
    aspectRatio: 1,
    contentFit: 'contain',
    variant: 'card',
    label: { title: '곰돌이', subtitle: 'someone' },
  },
};

// eslint 경고 회피: sample은 PR-1에서만 export, 후속 PR에서 제거.
// runtime에 사용되지 않으므로 TAG는 미사용 — placeholder.
void TAG;

const styles = StyleSheet.create({
  base: {
    width: '100%',
    borderRadius: Radii.lg,
    overflow: 'hidden',
  },
  overlayContainer: {
    backgroundColor: ThemeA.bg2,
  },
  cardContainer: {
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  image: { width: '100%', height: '100%' },
  fallbackIcon: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topRight: { position: 'absolute', top: 6, right: 6 },
  overlayLabel: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 6,
    paddingVertical: 5,
    backgroundColor: 'rgba(43,36,24,0.55)',
  },
  overlayLabelText: { color: '#fff', fontSize: 10, fontWeight: '600' },
  overlayLabelSubtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 9, marginTop: 1 },
  belowLabel: { padding: 10 },
  belowLabelTitle: { fontSize: 12, fontWeight: '700', color: ThemeA.ink },
  belowLabelSubtitle: { fontSize: 11, color: ThemeA.ink2, marginTop: 2 },
});
