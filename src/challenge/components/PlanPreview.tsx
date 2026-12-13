import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { B } from '@/src/benchmark/theme';
import { partOf, perDayByPart } from '@/src/lib/challenge';

const HEIGHT = 80;

/**
 * The plan members get: a bar per day for the first exercise (rest days as a
 * thin line, the big third part in dark green), then each exercise's daily
 * number in each quarter. The bars are decorative to VoiceOver; the numbers
 * say the same thing.
 */
export function PlanPreview({ exercises }: { exercises: { name: string; targets: number[] }[] }) {
  const first = exercises[0]?.targets ?? [];
  const max = Math.max(1, ...first);
  return (
    <View style={styles.card}>
      <View style={styles.bars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {first.map((t, i) => (
          <View
            key={i}
            style={[
              styles.bar,
              t === 0
                ? styles.rest
                : {
                    height: Math.max(4, Math.round((t / max) * HEIGHT)),
                    backgroundColor: partOf(i, first.length) === 2 ? B.green : '#4E6B58',
                  },
            ]}
          />
        ))}
      </View>
      <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={[styles.head, styles.nameCol]}>A day</Text>
        {[1, 2, 3, 4].map((k) => (
          <Text key={k} style={[styles.head, styles.num]}>
            Part {k}
          </Text>
        ))}
      </View>
      {exercises.map((x, i) => {
        const parts = perDayByPart(x.targets);
        return (
          <View
            key={i}
            style={styles.row}
            accessible
            accessibilityLabel={`${x.name} a day: ${parts.map((n, k) => `part ${k + 1}, ${n || 'rest'}`).join('; ')}`}
          >
            <Text style={[styles.exName, styles.nameCol]} numberOfLines={1}>
              {x.name}
            </Text>
            {parts.map((n, k) => (
              <Text key={k} style={[styles.value, styles.num]}>
                {n || '–'}
              </Text>
            ))}
          </View>
        );
      })}
      <Text style={styles.note}>
        The challenge is split into 4 equal parts: easy, a bit more, the big part, then easing off.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: B.surface, borderRadius: 12, padding: 12, gap: 8 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: HEIGHT, gap: 2 },
  bar: { flex: 1, borderRadius: 2 },
  rest: { height: 4, borderRadius: 2, backgroundColor: B.barEmpty },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  nameCol: { flex: 1 },
  num: { width: 52, textAlign: 'right' },
  head: { fontSize: 12, color: B.muted },
  exName: { fontSize: 14, fontWeight: '600', color: B.text },
  value: { fontSize: 15, fontWeight: '700', color: B.green, fontVariant: ['tabular-nums'] },
  note: { fontSize: 12, lineHeight: 17, color: B.muted },
});
