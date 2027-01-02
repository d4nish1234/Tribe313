import { Pressable, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { palette } from '@/src/theme';

/**
 * A pill to filter or choose with: white, solid green when it's on. `multiple`
 * when several can be on at once (VoiceOver then calls it a checkbox).
 */
export function ChoiceChip({
  label,
  selected,
  onPress,
  multiple,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  multiple?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityState={multiple ? { checked: selected } : { selected }}
      hitSlop={4}
      style={({ pressed }) => [styles.chip, selected && styles.on, pressed && styles.pressed]}
    >
      <Text style={[styles.text, selected && styles.textOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 6,
    flexShrink: 1, // a long name wraps instead of running off the screen
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    justifyContent: 'center',
  },
  on: { backgroundColor: palette.primary, borderColor: palette.primary },
  pressed: { opacity: 0.7 },
  text: { fontSize: 13, fontWeight: '600', color: palette.text },
  textOn: { color: '#FFFFFF' },
});
