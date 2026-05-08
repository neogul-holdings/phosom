import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { RoundIconButton } from '@/components/RoundIconButton';
import { Spacing, ThemeA } from '@/constants/theme';
import { goBackOrHome } from '@/lib/navigation';

type Props = {
  title: string;
  bookmarked: boolean;
  onToggleBookmark: () => void;
  /** When provided, renders a share button between the title and the
      bookmark toggle. Caller decides eligibility — typically owner-
      published frames whose visibility lets a non-creator open the
      shareId URL (PUBLIC / LINK_ONLY). */
  onShare?: () => void;
};

export function FrameDetailHeader({ title, bookmarked, onToggleBookmark, onShare }: Props) {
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
      <RoundIconButton
        icon={bookmarked ? 'bookmark-fill' : 'bookmark'}
        onPress={onToggleBookmark}
        accessibilityLabel={bookmarked ? '책갈피 해제' : '책갈피 추가'}
        color={bookmarked ? ThemeA.accent : ThemeA.ink}
        iconSize={18}
      />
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
