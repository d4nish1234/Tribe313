import { IconButton } from 'react-native-paper';
import { router } from 'expo-router';
import { palette } from '@/src/theme';

/** The X at the top right of a screen that opens as a sheet (New event, Edit event). Set in app/_layout.tsx. */
export function HeaderClose() {
  return (
    <IconButton
      icon="close"
      iconColor={palette.text}
      size={24}
      style={{ margin: 0 }}
      onPress={() => router.back()}
      accessibilityLabel="Close"
    />
  );
}
