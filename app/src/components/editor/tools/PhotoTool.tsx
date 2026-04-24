import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icon, IconName } from '@/components/Icon';
import { ThemeA } from '@/constants/theme';

import { toolStyles } from './toolStyles';

export function PhotoTool({
  onGallery,
  onCamera,
}: {
  onGallery: () => void;
  onCamera: () => void;
}) {
  return (
    <>
      <Text style={toolStyles.label}>이미지</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <PhotoToolBtn icon="image" label="갤러리" onPress={onGallery} />
        <PhotoToolBtn icon="camera" label="촬영" onPress={onCamera} />
      </View>
    </>
  );
}

export function CameraTool({ onAddPhoto }: { onAddPhoto: () => void }) {
  return (
    <>
      <Text style={toolStyles.label}>카메라</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <PhotoToolBtn icon="plus" label="영역 추가" onPress={onAddPhoto} />
      </View>
    </>
  );
}

function PhotoToolBtn({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        flex: 1,
        paddingVertical: 10,
        paddingHorizontal: 6,
        borderRadius: 12,
        backgroundColor: ThemeA.card,
        borderWidth: 1,
        borderColor: ThemeA.line,
        alignItems: 'center',
        gap: 4,
      }}>
      <Icon name={icon} size={20} color={ThemeA.ink} />
      <Text style={{ fontSize: 10, color: ThemeA.ink2 }}>{label}</Text>
    </Pressable>
  );
}
