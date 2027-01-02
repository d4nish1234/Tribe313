import { useRef, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardCover } from '@/src/hooks/useKeyboardCover';
import { palette } from '@/src/theme';

/**
 * A screen's main button, pinned under the scrolling part and always in view:
 * with the keyboard open it sits just above it. Put it after a plain ScrollView
 * or FlatList (not FormScroll, which would make room for the keyboard twice) in
 * a `flex: 1` View that reaches the bottom of the screen.
 */
export function PinnedFooter({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const keyboard = useKeyboardCover(ref);
  return (
    <View ref={ref} collapsable={false} style={{ paddingBottom: keyboard }}>
      <View style={[styles.footer, { paddingBottom: keyboard ? 12 : 12 + insets.bottom }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 4,
    backgroundColor: palette.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.border,
  },
});
