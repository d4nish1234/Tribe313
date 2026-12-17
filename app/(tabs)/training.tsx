import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { Redirect } from 'expo-router';
import { useAuth } from '@/src/contexts/AuthContext';
import { useTrainingOnboarded } from '@/src/hooks/useTrainingOnboarded';
import { useAccess } from '@/src/hooks/useAccess';
import { markSeen } from '@/src/activity/track';
import { getVersion, latestVersion } from '@/src/benchmark/registry';
import { useAssignments, useBenchmarkProfile, useBenchmarkSessions } from '@/src/benchmark/hooks';
import { WorkoutDaysPrompt } from '@/src/benchmark/components/WorkoutDays';
import { dayOfWorkout, normalizeDays } from '@/src/lib/schedule';
import { knownSessions, weakestFirst } from '@/src/benchmark/engine/score';
import { buildWorkouts } from '@/src/benchmark/engine/workouts';
import { ExplainProvider, InfoLink, useExplain } from '@/src/benchmark/components/Explain';
import { LevelBars } from '@/src/benchmark/components/Bits';
import { displayResult } from '@/src/benchmark/components/display';
import { CoachExtras } from '@/src/benchmark/components/CoachExtras';
import { TestPlanBody, WeightNote } from '@/src/benchmark/components/TestPlan';
import { WeekWorkouts } from '@/src/benchmark/components/WeekWorkouts';
import { useSwapExercise } from '@/src/benchmark/components/SwapExercise';
import { cleanSwaps, type Swaps } from '@/src/benchmark/engine/swaps';
import { exerciseLibrary } from '@/src/benchmark/exercises';
import { CardBox, CardRow, ExpandableCard, SectionHeader } from '@/src/components/Cards';
import { Ionicons } from '@expo/vector-icons';
import { B } from '@/src/benchmark/theme';
import type { BenchmarkVersion, Session } from '@/src/benchmark/types';

/**
 * Training tab: what to do between benchmarks. This week's workouts, extra
 * exercises from a coach, every test's plan (weakest first) and general tips.
 * Built from the latest benchmark; logging one is on the Benchmark tab.
 */
export default function TrainingTab() {
  const access = useAccess();
  // Training is built from benchmarks, so it goes with the Benchmark switch.
  if (!access.benchmark) {
    if (access.challenge) return <Redirect href="/challenge" />;
    return (
      <View style={styles.center}>
        <Text style={styles.welcome}>You’re in 👋</Text>
        <Text style={styles.welcomeSub}>A coach will set up what you can use. It shows up here as soon as they do.</Text>
      </View>
    );
  }
  return <TrainingFirstRun />;
}

/**
 * Training onboarding (height, workout days) the first time a member with
 * Training opens it on this phone. Members without Benchmark never see it.
 * Nothing renders while the flag is read (a few ms), so Training doesn't
 * flash or start its listeners first.
 */
function TrainingFirstRun() {
  const { firebaseUser } = useAuth();
  const onboarded = useTrainingOnboarded(firebaseUser?.uid);
  if (onboarded === false) return <Redirect href="/training-onboarding" />;
  if (onboarded === undefined) return null;
  return (
    <ExplainProvider>
      <Training />
    </ExplainProvider>
  );
}

function Training() {
  const { firebaseUser } = useAuth();
  const { loading, sessions } = useBenchmarkSessions(firebaseUser?.uid);
  const { assignments } = useAssignments(firebaseUser?.uid);
  const explain = useExplain();
  const known = useMemo(() => knownSessions(sessions), [sessions]);
  const latest = known[0] ?? null;
  const v = latest ? getVersion(latest.version)! : latestVersion();
  const { profile } = useBenchmarkProfile(firebaseUser?.uid);
  const swaps = useMemo(() => cleanSwaps(exerciseLibrary(), profile?.swaps), [profile?.swaps]);
  const workouts = useMemo(() => buildWorkouts(v, latest, swaps), [v, latest, swaps]);
  const swapper = useSwapExercise(v, swaps);
  const savedDays = useMemo(() => normalizeDays(profile?.workoutDays), [profile?.workoutDays]);
  const names = useMemo(() => workouts.map((w) => w.name), [workouts]);
  const dayOf = useMemo(() => dayOfWorkout(savedDays, names), [savedDays, names]);
  const [openTest, setOpenTest] = useState<string | null>(null);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  const tested = latest ? weakestFirst(latest).filter((k) => v.levelFor(k, latest) !== null) : [];
  const untested = v.scoredKeys.filter((k) => !tested.includes(k));
  const testOrder = [...tested, ...untested];

  return (
    <ScrollView style={{ backgroundColor: B.background }} contentContainerStyle={styles.content}>
      {!latest ? (
        <View style={styles.notice}>
          <Text style={styles.body}>
            Do your first benchmark on the Benchmark tab to get a plan built for you. Until then, every test
            shows the “Reach L1” plan.
          </Text>
        </View>
      ) : null}

      {/* Workouts */}
      <SectionHeader
        title="Your 3 workouts this week"
        right={<InfoLink label="How?" onPress={() => explain(v.explainer('week'))} />}
      />
      <WeightNote latest={latest} />
      <WeekWorkouts
        v={v}
        workouts={workouts}
        bodyweight={latest?.bodyweight ?? null}
        dayOf={dayOf}
        onSwap={swapper.swap}
        onUndo={swapper.undo}
        onOpen={() => markSeen('training')}
      />
      {swapper.sheet}
      <WorkoutDaysPrompt saved={savedDays} names={names} />

      <CoachExtras v={v} assignments={assignments} bodyweight={latest?.bodyweight ?? null} />

      {/* Tests */}
      <SectionHeader
        title="Your tests, weakest first"
        right={<InfoLink label="Levels?" onPress={() => explain(v.explainer('levels'))} />}
      />
      <WeightNote latest={latest} />
      {testOrder.map((key) => (
        <TestCard
          key={`${key}:${latest?.date ?? 'none'}`}
          v={v}
          testKey={key}
          latest={latest}
          swaps={swaps}
          open={openTest === key}
          onToggle={() => {
            if (openTest !== key) markSeen('training');
            setOpenTest(openTest === key ? null : key);
          }}
        />
      ))}

      {/* Good to know */}
      <SectionHeader title="Good to know" />
      <CardBox>
        {v.goodToKnow.map((g, i) => (
          <CardRow
            key={g.explainer}
            first={i === 0}
            left={<Ionicons name="information-circle-outline" size={20} color={B.green} />}
            title={g.label}
            onPress={() => explain(v.explainer(g.explainer))}
          />
        ))}
      </CardBox>
    </ScrollView>
  );
}

function TestCard({
  v,
  testKey,
  latest,
  swaps,
  open,
  onToggle,
}: {
  v: BenchmarkVersion;
  testKey: string;
  latest: Session | null;
  swaps: Swaps;
  open: boolean;
  onToggle: () => void;
}) {
  const t = v.tests[testKey];
  const level = latest ? v.levelFor(testKey, latest) : null;
  const result = latest ? displayResult(v, testKey, latest) : null;
  return (
    <ExpandableCard
      title={t.name}
      subtitle={result ?? 'Not tested yet'}
      right={<LevelBars level={level} />}
      open={open}
      onToggle={onToggle}
    >
      <TestPlanBody v={v} testKey={testKey} latest={latest} swaps={swaps} />
    </ExpandableCard>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  welcome: { fontSize: 18, fontWeight: '700', color: B.text, marginBottom: 6 },
  welcomeSub: { fontSize: 14, lineHeight: 20, color: B.muted, textAlign: 'center', paddingHorizontal: 32 },
  content: { padding: 16, gap: 10, width: '100%', maxWidth: 560, alignSelf: 'center', paddingBottom: 40 },
  notice: { backgroundColor: B.goldSoft, borderRadius: 12, padding: 12 },
  body: { fontSize: 16, color: B.text, lineHeight: 22 },
});
