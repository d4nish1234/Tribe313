import { useState } from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';
import { ExpandableCard } from '@/src/components/Cards';
import type { Workout } from '../engine/workouts';
import type { PlanLine } from '../engine/swaps';
import { glossaryFor } from '../glossary';
import { PLAN_LABELS, type BenchmarkVersion } from '../types';
import { B, TAP } from '../theme';
import { ExplainText, useExplain } from './Explain';
import { DAY_LONG } from '@/src/lib/schedule';

/**
 * The member's three workouts for the week, each a card that opens to its
 * exercises. Shown on the Training tab. `bodyweight` fills in the
 * pounds for "% of bodyweight". `dayOf` (workout name → weekday, from the
 * member's workout days) puts each workout's day in its subtitle. With
 * `onSwap`/`onUndo` (useSwapExercise), each exercise gets a swap button and a
 * swapped one says what it replaced. `onOpen` runs when a workout is opened.
 * Needs an ExplainProvider above it.
 */
export function WeekWorkouts({
  v,
  workouts,
  bodyweight,
  dayOf,
  onSwap,
  onUndo,
  onOpen,
}: {
  v: BenchmarkVersion;
  workouts: Workout[];
  bodyweight: number | null;
  dayOf?: Map<string, number>;
  onSwap?: (testKey: string, line: PlanLine) => void;
  onUndo?: (testKey: string, line: PlanLine) => void;
  onOpen?: () => void;
}) {
  const [openName, setOpenName] = useState<string | null>(null);
  const today = new Date().getDay();

  return (
    <>
      {workouts.map((w) => {
        const open = openName === w.name;
        const day = dayOf?.get(w.name);
        const when = day == null ? '' : day === today ? `Today, ${DAY_LONG[day]} · ` : `${DAY_LONG[day]} · `;
        return (
          <ExpandableCard
            key={w.name}
            title={w.name}
            subtitle={`${when}About 50–60 min`}
            open={open}
            onToggle={() => {
              if (!open) onOpen?.();
              setOpenName(open ? null : w.name);
            }}
          >
            <WorkoutExercises v={v} workout={w} bodyweight={bodyweight} onSwap={onSwap} onUndo={onUndo} />
          </ExpandableCard>
        );
      })}
    </>
  );
}

/**
 * One workout's exercises: the warm-up, then a block per test.
 */
function WorkoutExercises({
  v,
  workout,
  bodyweight,
  onSwap,
  onUndo,
}: {
  v: BenchmarkVersion;
  workout: Workout;
  bodyweight: number | null;
  onSwap?: (testKey: string, line: PlanLine) => void;
  onUndo?: (testKey: string, line: PlanLine) => void;
}) {
  const explain = useExplain();
  // Exercise numbers carry on across blocks; 1 is the warm-up.
  const starts = workout.blocks.map(
    (_, i) => 2 + workout.blocks.slice(0, i).reduce((t, b) => t + b.lines.length, 0),
  );
  return (
    <>
      <Text style={styles.exercise}>
        1.{' '}
        <RNText style={styles.link} onPress={() => explain(v.explainer('warmup'))}>
          10 min warm-up
        </RNText>
      </Text>
      {workout.blocks.map((b, bi) => (
        <View key={b.testKey} style={{ marginTop: 10 }}>
          <View style={styles.blockHeader}>
            <Text style={styles.blockTitle}>For {b.testName.toLowerCase()}</Text>
            <Text style={styles.muted}>{PLAN_LABELS[b.plan]}</Text>
          </View>
          {b.lines.map((line, ei) => (
            <View key={line.planText} style={styles.exerciseRow}>
              <Text style={styles.exerciseNum}>{starts[bi] + ei}.</Text>
              <View style={{ flex: 1 }}>
                <ExplainText text={line.text} glossary={glossaryFor(v)} bodyweight={bodyweight} />
                {line.swapped ? (
                  <View style={styles.swapNote}>
                    <Text style={styles.swapText}>Instead of {line.swapped.from.name}</Text>
                    {onUndo ? (
                      <Pressable
                        onPress={() => onUndo(b.testKey, line)}
                        accessibilityRole="button"
                        accessibilityLabel={`Undo, go back to ${line.swapped.from.name}`}
                        hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
                      >
                        <Text style={styles.undo}>Undo</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </View>
              {onSwap && line.baseId ? (
                <Pressable
                  onPress={() => onSwap(b.testKey, line)}
                  accessibilityRole="button"
                  accessibilityLabel={`Swap ${line.text}`}
                  accessibilityHint="Choose a different exercise"
                  style={({ pressed }) => [
                    styles.swapButton,
                    line.swapped && { backgroundColor: B.goldSoft },
                    pressed && { opacity: 0.6 },
                  ]}
                >
                  <Ionicons name="swap-horizontal" size={20} color={line.swapped ? B.goldText : B.muted} />
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  muted: { color: B.muted, fontSize: 13 },
  link: { color: B.green, textDecorationLine: 'underline' },
  exercise: { fontSize: 16, color: B.text, lineHeight: 23 },
  exerciseRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 4 },
  swapNote: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  swapText: { fontSize: 13, color: B.goldText },
  undo: { fontSize: 13, color: B.goldText, fontWeight: '700', textDecorationLine: 'underline' },
  swapButton: {
    width: TAP,
    height: TAP,
    borderRadius: TAP / 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -10,
    marginBottom: -6,
  },
  exerciseNum: { width: 22, color: B.muted, fontSize: 16, lineHeight: 23 },
  blockHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  blockTitle: { fontSize: 13, fontWeight: '700', color: B.green, textTransform: 'uppercase', letterSpacing: 0.3 },
});
