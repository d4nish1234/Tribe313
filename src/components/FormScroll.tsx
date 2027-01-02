import { ScrollView, type ScrollViewProps } from 'react-native';

/**
 * The ScrollView for every screen with something to type in. When the keyboard
 * opens, the layout stays where it is and iOS scrolls, in step with the
 * keyboard, only if the field would be covered.
 *
 * Don't put a form in React Native's KeyboardAvoidingView instead: it resizes
 * the screen, so the form moves while Paper's label is still animating, and the
 * field's outline jumps ahead of its own label and cursor.
 */
export function FormScroll(props: ScrollViewProps) {
  return <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" {...props} />;
}
