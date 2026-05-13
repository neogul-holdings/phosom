// 탐색 탭의 정렬 드롭다운 — 검색바 우측에 pill 트리거로 노출되고,
// 누르면 트리거 바로 아래에 작은 패널이 떠 두 옵션(인기순 / 최신순)을
// 보여준다.
//
// 위치 결정: 버튼이 마운트된 후 measureInWindow로 실제 좌표를 잡고
// Modal 내부 패널을 그 좌표 기준으로 absolute 배치. 렌더 트리 어디에
// 박혀 있든(스크롤 헤더 안 등) 트리거 바로 아래에 떨어진다.
//
// 두 옵션밖에 없어 BottomSheet나 ActionSheet는 과한 UI라고 판단해
// inline-anchored panel 방식을 택했다.

import React, { useCallback, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutRectangle,
} from 'react-native';

import { Icon } from '@/components/Icon';
import { Radii, ThemeA } from '@/constants/theme';

export type ExploreSortMode = 'popular' | 'latest';

const OPTIONS: { id: ExploreSortMode; label: string }[] = [
  { id: 'popular', label: '인기순' },
  { id: 'latest', label: '최신순' },
];

const PANEL_WIDTH = 120;
const PANEL_GAP = 6;

type Props = {
  value: ExploreSortMode;
  onChange: (next: ExploreSortMode) => void;
};

export function ExploreSortDropdown({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<LayoutRectangle | null>(null);
  // measureInWindow needs a ref to a host component; Pressable forwards.
  const triggerRef = useRef<View | null>(null);

  const currentLabel = OPTIONS.find((o) => o.id === value)?.label ?? '';

  const openMenu = useCallback(() => {
    triggerRef.current?.measureInWindow?.((x, y, w, h) => {
      setAnchor({ x, y, width: w, height: h });
      setOpen(true);
    });
  }, []);

  const closeMenu = useCallback(() => setOpen(false), []);

  const handlePick = useCallback(
    (next: ExploreSortMode) => {
      setOpen(false);
      onChange(next);
    },
    [onChange],
  );

  // Right-align the panel under the trigger; clamp to keep it on-screen
  // when the trigger sits very close to the right edge.
  const panelStyle = anchor
    ? {
        position: 'absolute' as const,
        top: anchor.y + anchor.height + PANEL_GAP,
        left: Math.max(8, anchor.x + anchor.width - PANEL_WIDTH),
        width: PANEL_WIDTH,
      }
    : null;

  return (
    <>
      <Pressable
        ref={triggerRef}
        onPress={openMenu}
        style={styles.trigger}
        accessibilityRole="button"
        accessibilityLabel={`정렬: ${currentLabel}`}>
        <Text style={styles.triggerText}>{currentLabel}</Text>
        <Icon name="chevron-down" size={12} color={ThemeA.ink2} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={closeMenu}>
        <Pressable style={styles.backdrop} onPress={closeMenu}>
          {panelStyle && (
            <View style={[styles.panel, panelStyle]}>
              {OPTIONS.map((opt) => {
                const active = opt.id === value;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => handlePick(opt.id)}
                    style={[styles.option, active && styles.optionActive]}>
                    <Text style={[styles.optionText, active && styles.optionTextActive]}>
                      {opt.label}
                    </Text>
                    {active && <Icon name="check" size={14} color={ThemeA.accent} />}
                  </Pressable>
                );
              })}
            </View>
          )}
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  triggerText: {
    fontSize: 13,
    fontWeight: '700',
    color: ThemeA.ink,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.10)',
  },
  panel: {
    backgroundColor: ThemeA.card,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: ThemeA.line,
    paddingVertical: 4,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  option: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  optionActive: {
    backgroundColor: ThemeA.bg2,
  },
  optionText: {
    fontSize: 13,
    fontWeight: '600',
    color: ThemeA.ink,
  },
  optionTextActive: {
    fontWeight: '800',
    color: ThemeA.accent,
  },
});
