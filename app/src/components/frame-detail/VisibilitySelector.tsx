// Inline visibility picker — pill segments for the three server-side
// visibility values, optionally with a 4th "미등록" segment for the
// pre-publish register flow.
//
// Used in two places:
//   - frame-register: pre-publish selection. Includes the 4th "미등록"
//     option (LOCAL_ONLY) so a user who doesn't want to upload at all
//     can pick it directly without going through the post-save
//     "지금 게시 / 나중에" prompt.
//   - frame-detail:   owner-only post-publish edit. The frame is
//     already on the server so 3-way is the right shape.
// Both share copy + visuals; the only difference is the option set
// and whether `disabled` is set.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { FrameVisibility } from '@/online';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

/** Picker value used by frame-register. Adds LOCAL_ONLY to the server
   visibility set to express "save locally, do not upload". */
export type RegisterVisibility = FrameVisibility | 'LOCAL_ONLY';

type Option<V extends RegisterVisibility> = { value: V; label: string; hint: string };

const SERVER_OPTIONS: Option<FrameVisibility>[] = [
  { value: 'PUBLIC', label: '공개', hint: '누구나 탐색에서 볼 수 있어요' },
  { value: 'LINK_ONLY', label: '링크만', hint: '링크 받은 사람만 볼 수 있어요' },
  { value: 'PRIVATE', label: '비공개', hint: '나만 볼 수 있어요' },
];

// LINK_ONLY를 뺀 2-way 옵션. asset 도메인은 PUBLIC/PRIVATE만 지원해서
// 스티커 상세에서 이 셋을 사용한다.
const ASSET_OPTIONS: Option<FrameVisibility>[] = SERVER_OPTIONS.filter(
  (o) => o.value !== 'LINK_ONLY',
);

const LOCAL_ONLY_OPTION: Option<'LOCAL_ONLY'> = {
  value: 'LOCAL_ONLY',
  label: '미등록',
  hint: '서버에 올리지 않고 이 기기에만 저장해요',
};

const REGISTER_OPTIONS: Option<RegisterVisibility>[] = [
  ...SERVER_OPTIONS,
  LOCAL_ONLY_OPTION,
];

type ServerProps = {
  value: FrameVisibility;
  onChange: (next: FrameVisibility) => void;
  disabled?: boolean;
  includeLocalOnly?: false;
  /** Drop the LINK_ONLY segment. asset-detail의 owner 컨트롤이
      PUBLIC/PRIVATE 2-way만 필요해서 true로 호출한다. */
  excludeLinkOnly?: boolean;
};

type RegisterProps = {
  value: RegisterVisibility;
  onChange: (next: RegisterVisibility) => void;
  disabled?: boolean;
  includeLocalOnly: true;
};

type Props = ServerProps | RegisterProps;

export function VisibilitySelector(props: Props) {
  const { value, disabled = false } = props;
  const options = props.includeLocalOnly
    ? REGISTER_OPTIONS
    : props.excludeLinkOnly
    ? ASSET_OPTIONS
    : SERVER_OPTIONS;
  const hint = options.find((o) => o.value === value)?.hint ?? '';
  return (
    <View>
      <View style={styles.row}>
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => {
                if (disabled) return;
                // The two prop shapes split here. Either branch keeps
                // the caller's onChange typed correctly without any
                // unsafe widening at the call site.
                if (props.includeLocalOnly) {
                  props.onChange(opt.value as RegisterVisibility);
                } else if (opt.value !== 'LOCAL_ONLY') {
                  props.onChange(opt.value as FrameVisibility);
                }
              }}
              disabled={disabled}
              style={[
                styles.segment,
                active ? styles.segmentActive : styles.segmentInactive,
                disabled && { opacity: 0.5 },
              ]}>
              <Text style={[styles.label, active && styles.labelActive]}>{opt.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.hint}>{hint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  segment: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radii.lg,
    alignItems: 'center',
    borderWidth: 1,
  },
  segmentActive: {
    backgroundColor: ThemeA.ink,
    borderColor: ThemeA.ink,
  },
  segmentInactive: {
    backgroundColor: ThemeA.card,
    borderColor: ThemeA.line,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: ThemeA.ink,
  },
  labelActive: {
    color: '#fff',
  },
  hint: {
    fontSize: 12,
    color: ThemeA.ink2,
    marginTop: 6,
  },
});
