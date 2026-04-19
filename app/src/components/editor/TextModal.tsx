import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Radii, ThemeA } from '@/constants/theme';

type Props = {
  visible: boolean;
  draft: string;
  onChangeDraft: (v: string) => void;
  onCancel: () => void;
  onCommit: () => void;
};

export function TextModal({ visible, draft, onChangeDraft, onCancel, onCommit }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>텍스트 입력</Text>
          <TextInput
            value={draft}
            onChangeText={onChangeDraft}
            placeholder="예: 우리의 봄날"
            placeholderTextColor={ThemeA.muted}
            style={styles.input}
            autoFocus
            multiline
          />
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            <Pressable
              onPress={onCancel}
              style={[styles.btn, { backgroundColor: ThemeA.bg2 }]}>
              <Text style={{ color: ThemeA.ink, fontWeight: '600' }}>취소</Text>
            </Pressable>
            <Pressable
              onPress={onCommit}
              style={[styles.btn, { backgroundColor: ThemeA.ink }]}>
              <Text style={{ color: '#fff', fontWeight: '700' }}>추가</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  sheet: {
    backgroundColor: ThemeA.bg,
    borderRadius: Radii.xl,
    padding: 20,
    width: '100%',
    maxWidth: 400,
  },
  title: { fontSize: 16, fontWeight: '700', color: ThemeA.ink, marginBottom: 10 },
  input: {
    borderWidth: 1,
    borderColor: ThemeA.line,
    borderRadius: 10,
    backgroundColor: ThemeA.card,
    padding: 12,
    color: ThemeA.ink,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  btn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
});
