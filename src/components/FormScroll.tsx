import { useRef, type ComponentRef } from 'react';
import { Platform, ScrollView, View, type ScrollViewProps } from 'react-native';
import { useKeyboardCover } from '@/src/hooks/useKeyboardCover';

/**
 * The ScrollView for every screen with something to type in. When the keyboard
 * opens, the layout stays where it is and the form scrolls only if the field
 * would be covered. iOS does that itself, in step with the keyboard; Android
 * does it once the form ends where the keyboard starts.
 *
 * Don't put a form in React Native's KeyboardAvoidingView instead: it resizes
 * the screen, so the form moves while Paper's label is still animating, and the
 * field's outline jumps ahead of its own label and cursor.
 */
export function FormScroll(props: ScrollViewProps) {
  return Platform.OS === 'android' ? (
    <AndroidFormScroll {...props} />
  ) : (
    <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" {...props} />
  );
}

function AndroidFormScroll(props: ScrollViewProps) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const cover = useKeyboardCover(ref);
  return (
    <View ref={ref} collapsable={false} style={{ flex: 1, paddingBottom: cover }}>
      <ScrollView keyboardShouldPersistTaps="handled" {...props} />
    </View>
  );
}
