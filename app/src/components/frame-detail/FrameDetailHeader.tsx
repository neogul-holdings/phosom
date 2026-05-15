import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { RoundIconButton } from '@/components/RoundIconButton';
import { Spacing, ThemeA } from '@/constants/theme';
import { goBackOrHome } from '@/lib/navigation';

type Props = {
  title: string;
  /** Like state for the heart toggle. `null` = control hidden (e.g. the
      frame is local-only and has no server identity to like against). */
  liked: boolean | null;
  onToggleLike?: () => void;
  /** When provided, renders a share button between the title and the
      like toggle. Caller decides eligibility — typically owner-
      published frames whose visibility lets a non-creator open the
      shareId URL (PUBLIC / LINK_ONLY). */
  onShare?: () => void;
};

export function FrameDetailHeader({ title, liked, onToggleLike, onShare }: Props) {
  const showLike = liked !== null && !!onToggleLike;
  return (
    <View style={styles.topBar}>
      <RoundIconButton icon="chevron-left" onPress={goBackOrHome} iconSize={18} />
      <Text style={styles.topTitle} numberOfLines={1}>
        {title}
      </Text>
      {onShare && (
        <RoundIconButton
          icon="share"
          onPress={onShare}
          accessibilityLabel="공유"
          iconSize={18}
        />
      )}
      {showLike && (
        <RoundIconButton
          icon={liked ? 'heart-fill' : 'heart'}
          onPress={onToggleLike}
          accessibilityLabel={liked ? '좋아요 해제' : '좋아요'}
          color={liked ? ThemeA.accent : ThemeA.ink}
          iconSize={18}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: Spacing.four,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: ThemeA.line,
  },
  topTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: ThemeA.ink,
  },
});
