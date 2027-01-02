import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { palette } from '@/src/theme';

/**
 * A row of two to four choices where one is on: solid green, like every other
 * "on" in the app. Use it instead of Paper's SegmentedButtons (gold).
 */
export function SegmentedToggle<T extends string>({
  value,
  onChange,
  options,
}: {
  /** Undefined: nothing chosen yet. */
  value: T | undefined;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
}) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            style={({ pressed }) => [styles.option, i > 0 && styles.divider, on && styles.on, pressed && styles.pressed]}
          >
            <Text style={[styles.text, on && styles.textOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: palette.surface,
  },
  option: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  divider: { borderLeftWidth: 1, borderLeftColor: palette.border },
  on: { backgroundColor: palette.primary },
  pressed: { opacity: 0.7 },
  text: { fontSize: 15, fontWeight: '600', color: palette.text, textAlign: 'center' },
  textOn: { color: '#FFFFFF' },
});
