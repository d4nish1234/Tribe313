import { useEffect, useState, type ComponentRef, type RefObject } from 'react';
import { Keyboard, Platform, type View } from 'react-native';

/**
 * How much of the bottom of `ref`'s view the keyboard covers; 0 when it's
 * closed. Pad that view by it to keep everything in reach.
 *
 * Android draws the app behind the keyboard instead of shrinking the window,
 * so it's measured against the view: 0 if a phone does shrink it. iOS moves
 * with the keyboard, for a view that reaches the bottom of the screen.
 */
export function useKeyboardCover(ref: RefObject<ComponentRef<typeof View> | null>): number {
  const [cover, setCover] = useState(0);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      if (ios) {
        Keyboard.scheduleLayoutAnimation(e);
        setCover(e.endCoordinates.height);
      } else {
        ref.current?.measureInWindow((_x, y, _w, h) => setCover(Math.max(0, y + h - e.endCoordinates.screenY)));
      }
    });
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', (e) => {
      if (ios) Keyboard.scheduleLayoutAnimation(e);
      setCover(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [ref]);
  return cover;
}
