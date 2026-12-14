import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { B } from '@/src/benchmark/theme';
import { planCalendar, weekLabel } from '@/src/lib/challenge';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/**
 * Shade per part: easy, a bit more, the big part, easing off. Every text
 * colour here is at least 4.5:1 on its shade (WCAG AA for small text).
 */
const SHADES = [
  { bg: '#E6EFE8', fg: B.green, date: '#3A5444', label: 'Easy' },
  { bg: '#BFD5C5', fg: B.green, date: '#3A5444', label: 'A bit more' },
  { bg: B.green, fg: '#FFFFFF', date: '#FFFFFF', label: 'Big days' },
  { bg: '#4E7A5C', fg: '#FFFFFF', date: '#FFFFFF', label: 'Easing off' },
] as const;

/**
 * The plan members get, as a calendar: a row per week (Monday first), each
 * day with its date and reps, shaded by part, rest days dashed. With several
 * exercises, pills switch which one is shown. VoiceOver reads a week a line.
 */
export function PlanPreview({ start, exercises }: { start: string; exercises: { name: string; targets: number[] }[] }) {
  const [picked, setPicked] = useState(0);
  const ex = Math.min(picked, exercises.length - 1);
  const x = exercises[ex];
  const weeks = useMemo(() => (x ? planCalendar(start, x.targets) : []), [start, x]);
  if (!x) return null;
  const goal = x.targets.reduce((a, b) => a + b, 0);
  const workDays = x.targets.filter((t) => t > 0).length;
  const restDays = x.targets.length - workDays;

  return (
    <View style={styles.card}>
      {exercises.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pills}
          accessibilityRole="tablist"
          style={{ flexGrow: 0 }}
        >
          {exercises.map((e, i) => {
            const on = i === ex;
            return (
              <Pressable
                key={i}
                onPress={() => setPicked(i)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={({ pressed }) => [styles.pill, on && styles.pillOn, pressed && { opacity: 0.8 }]}
              >
                <Text style={[styles.pillText, on && styles.pillTextOn]}>{e.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
      <Text style={styles.summary}>
        {goal} {x.name.toLowerCase()} · {workDays} workout {workDays === 1 ? 'day' : 'days'} · {restDays} rest
      </Text>
      <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {WEEKDAYS.map((d) => (
          <Text key={d} style={[styles.cell, styles.weekday]}>
            {d.toUpperCase()}
          </Text>
        ))}
      </View>
      {weeks.map((week, w) => (
        <View key={w} style={styles.row} accessible accessibilityLabel={weekLabel(week)}>
          {week.map((day, i) => {
            if (!day) return <View key={i} style={styles.cell} />;
            const s = day.part === null ? null : SHADES[day.part];
            return (
              <View key={i} style={[styles.cell, styles.day, s ? { backgroundColor: s.bg } : styles.rest]}>
                <Text style={[styles.date, { color: s ? s.date : B.muted }]} numberOfLines={1}>
                  {day.label}
                </Text>
                <Text
                  style={s ? [styles.reps, day.reps >= 1000 && styles.repsLong, { color: s.fg }] : styles.restText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {s ? day.reps : 'Rest'}
                </Text>
              </View>
            );
          })}
        </View>
      ))}
      <View style={styles.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {SHADES.map((s) => (
          <View key={s.label} style={styles.key}>
            <View style={[styles.swatch, { backgroundColor: s.bg }]} />
            <Text style={styles.keyText}>{s.label}</Text>
          </View>
        ))}
        <View style={styles.key}>
          <View style={[styles.swatch, styles.rest]} />
          <Text style={styles.keyText}>Rest</Text>
        </View>
      </View>
      <Text style={styles.note}>
        Starts easy, builds to the biggest days in part 3, then eases off. Missed reps carry to the next workout day.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: B.surface, borderRadius: 12, padding: 10, gap: 4 },
  pills: { gap: 8, paddingBottom: 6, paddingHorizontal: 2 },
  pill: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: B.border,
    backgroundColor: B.surface,
    justifyContent: 'center',
  },
  pillOn: { backgroundColor: B.green, borderColor: B.green },
  pillText: { fontSize: 14, fontWeight: '600', color: B.green },
  pillTextOn: { color: '#FFFFFF' },
  summary: { fontSize: 14, fontWeight: '600', color: B.green, paddingHorizontal: 4, paddingBottom: 6 },
  row: { flexDirection: 'row', gap: 4 },
  cell: { flex: 1, minWidth: 0 },
  weekday: { fontSize: 11, fontWeight: '600', color: B.muted, textAlign: 'center', paddingBottom: 2 },
  day: { height: 50, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  rest: { borderWidth: 1, borderStyle: 'dashed', borderColor: '#C9C9C9', backgroundColor: B.surface },
  date: { fontSize: 10, lineHeight: 12 },
  reps: { fontSize: 16, lineHeight: 19, fontWeight: '700', fontVariant: ['tabular-nums'] },
  // 4 digits fit a narrow day box; Android has no adjustsFontSizeToFit.
  repsLong: { fontSize: 13 },
  restText: { fontSize: 11, lineHeight: 19, color: B.muted },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 6, paddingTop: 8, paddingHorizontal: 4 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  keyText: { fontSize: 12, color: B.muted },
  note: { fontSize: 12, lineHeight: 17, color: B.muted, paddingTop: 6, paddingHorizontal: 4 },
});
