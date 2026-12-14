import { StyleSheet, View } from 'react-native';
import { Icon } from 'react-native-paper';
import { Image } from 'expo-image';
import { exerciseThumb } from '@/src/benchmark/howTo';
import { palette } from '@/src/theme';

/**
 * The square at the start of a workout row: the exercise's still frame when the
 * library has one, a figure for other library exercises, and lines for a
 * text-only exercise.
 */
export function ExerciseThumb({ exerciseId, size = 40 }: { exerciseId: string | null; size?: number }) {
  const still = exerciseId ? exerciseThumb(exerciseId) : null;
  const box = { width: size, height: size, borderRadius: 8 };
  if (still) {
    return (
      <View style={[box, styles.lib]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Image source={still} style={box} contentFit="cover" />
      </View>
    );
  }
  return (
    <View
      style={[box, exerciseId ? styles.lib : styles.text]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Icon
        source={exerciseId ? 'human-handsup' : 'text'}
        size={size * 0.55}
        color={exerciseId ? palette.primary : palette.goldText}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  lib: { backgroundColor: palette.primarySoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  text: { backgroundColor: palette.secondarySoft, alignItems: 'center', justifyContent: 'center' },
});
