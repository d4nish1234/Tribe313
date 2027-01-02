import type { ComponentProps } from 'react';
import { useWindowDimensions } from 'react-native';
import { Dialog } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** The share of the screen the keyboard and its suggestions bar can take, with a little to spare. */
const KEYBOARD_SHARE = 0.42;

/**
 * Paper's Dialog for a pop-up with something to type in. Paper centres its own
 * on the whole screen, so the keyboard covers the buttons. This one sits in the
 * space above the keyboard from the start, so it never has to move while
 * someone is typing. Anything that can get long goes in a Dialog.ScrollArea.
 */
export function FormDialog({ style, ...rest }: ComponentProps<typeof Dialog>) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const below = Math.round(height * KEYBOARD_SHARE);
  return (
    <Dialog
      {...rest}
      style={[{ marginTop: insets.top, marginBottom: below, maxHeight: height - below - insets.top - 8 }, style]}
    />
  );
}
