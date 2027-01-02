import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { HelperText, IconButton, Text } from 'react-native-paper';
import { Redirect, Stack, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/src/contexts/AuthContext';
import { AppButton } from '@/src/components/AppButton';
import { CardBox, CardRow, SectionHeader, cardStyles } from '@/src/components/Cards';
import { DateField } from '@/src/components/DateField';
import { Field } from '@/src/components/Field';
import { FormScroll } from '@/src/components/FormScroll';
import { errorMessage } from '@/src/lib/errors';
import { B, TAP } from '@/src/benchmark/theme';
import { REGION_FILTERS, exercisePickItems } from '@/src/benchmark/exercisePicker';
import { exerciseLibrary } from '@/src/benchmark/exercises';
import { pickOne } from '@/src/lib/picker';
import { useChallenges, useEntries, useToday } from '@/src/challenge/hooks';
import { deleteChallenge, saveChallenge } from '@/src/challenge/data';
import { ChallengeBoard } from '@/src/challenge/components/ChallengeBoard';
import { PlanPreview } from '@/src/challenge/components/PlanPreview';
import {
  DEFAULT_REST_DAYS,
  MAX_EXERCISES,
  addDays,
  canDeleteChallenge,
  canEditChallenge,
  challengeTitle,
  endLimits,
  firstFreeDay,
  lengthOf,
  namesLine,
  overlapping,
  planTargets,
  rangeLabel,
  shortDate,
  totalsOf,
  whenIs,
  type Challenge,
} from '@/src/lib/challenge';

/** Monday first, as the week reads; values are Date.getDay() numbers. */
const WEEK = [
  [1, 'Mon'],
  [2, 'Tue'],
  [3, 'Wed'],
  [4, 'Thu'],
  [5, 'Fri'],
  [6, 'Sat'],
  [0, 'Sun'],
] as const;
const MAX_GOAL = 100_000;
/** A new challenge's default length. */
const DEFAULT_DAYS = 28;

/**
 * One challenge. `new`, or one that hasn't started, opens the form; one that's
 * running, or past, shows what was set and the board.
 */
export default function ChallengeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isAdmin } = useAuth();
  const today = useToday();
  const { loading, challenges } = useChallenges();

  if (!isAdmin) return <Redirect href="/" />;
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }
  const saved = id === 'new' ? null : (challenges.find((c) => c.id === id) ?? null);
  if (id !== 'new' && !saved) {
    return (
      <View style={styles.center}>
        <Text style={cardStyles.muted}>This challenge has been deleted.</Text>
      </View>
    );
  }
  if (saved && !canEditChallenge(saved, today)) return <Details challenge={saved} today={today} />;
  // Keyed so the form starts from the saved challenge once, not on every live update.
  return <Form key={saved?.id ?? 'new'} saved={saved} today={today} all={challenges} />;
}

function restLabel(days: number[]) {
  const rest = WEEK.filter(([d]) => days.includes(d)).map(([, label]) => label);
  return rest.length ? rest.join(', ') : 'None';
}

function Details({ challenge: c, today }: { challenge: Challenge; today: string }) {
  const running = whenIs(c, today) === 'current';
  const { entries } = useEntries(c.id, canDeleteChallenge(c, today));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** For one started by mistake. The onChallengeDelete function deletes the entries. */
  const remove = () => {
    const logged = entries.filter((e) => totalsOf(c, e).some((n) => n > 0)).length;
    const who =
      logged === 0
        ? 'Nobody has logged any reps yet.'
        : `${logged} ${logged === 1 ? 'member has' : 'members have'} logged reps. Their reps will be deleted too.`;
    Alert.alert(`Delete ${challengeTitle(c)}?`, `It’s running now. ${who} This can’t be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          setError(null);
          try {
            await deleteChallenge(c.id);
            router.back();
          } catch (e: any) {
            setError(errorMessage(e, 'Couldn’t delete. Check your internet and try again.'));
            setBusy(false);
          }
        },
      },
    ]);
  };

  return (
    <ScrollView style={{ backgroundColor: B.background }} contentContainerStyle={cardStyles.content}>
      <Stack.Screen options={{ title: challengeTitle(c) }} />
      <CardBox>
        <CardRow
          first
          title="Dates"
          right={<Text style={styles.value}>{`${rangeLabel(c.start, c.end)} · ${lengthOf(c.start, c.end)} days`}</Text>}
          chevron={null}
          accessibilityRole="text"
        />
        {c.exercises.map((x, i) => (
          <CardRow
            key={i}
            title={x.name}
            right={<Text style={styles.value}>{x.goal.toLocaleString('en-CA')}</Text>}
            chevron={null}
            accessibilityRole="text"
          />
        ))}
        <CardRow title="Rest days" right={<Text style={styles.value}>{restLabel(c.restDays)}</Text>} chevron={null} accessibilityRole="text" />
      </CardBox>
      {running ? (
        <Text style={cardStyles.muted}>It’s running, so it can’t be changed. If it was started by mistake, you can delete it below.</Text>
      ) : null}
      <SectionHeader title="The plan" />
      <PlanPreview start={c.start} exercises={c.exercises} />
      <SectionHeader title="Board" />
      <ChallengeBoard challenge={c} today={today} rotate={false} showReps />
      {running ? (
        <>
          {error ? <HelperText type="error">{error}</HelperText> : null}
          <AppButton variant="text" tone="danger" onPress={remove} disabled={busy} loading={busy}>
            Delete this challenge
          </AppButton>
        </>
      ) : null}
    </ScrollView>
  );
}

interface Row {
  /** For React only. */
  key: number;
  exerciseId: string | null;
  name: string;
  goalText: string;
}

const goalOk = (t: string) => /^\d+$/.test(t) && Number(t) >= 1 && Number(t) <= MAX_GOAL;

function Form({ saved, today, all }: { saved: Challenge | null; today: string; all: Challenge[] }) {
  const { firebaseUser } = useAuth();
  const insets = useSafeAreaInsets();
  const exceptId = saved?.id;
  const firstStart = saved?.start ?? firstFreeDay(all, addDays(today, 1));
  const [name, setName] = useState(saved?.name ?? '');
  const [start, setStart] = useState(firstStart);
  const [end, setEnd] = useState(() => {
    if (saved) return saved.end;
    const { max } = endLimits(all, firstStart);
    const want = addDays(firstStart, DEFAULT_DAYS - 1);
    return want > max ? max : want;
  });
  const nextKey = useRef(saved?.exercises.length ?? 0);
  const [rows, setRows] = useState<Row[]>(() =>
    (saved?.exercises ?? []).map((x, i) => ({
      key: i,
      exerciseId: x.exerciseId,
      name: x.name,
      goalText: String(x.goal),
    })),
  );
  const [restDays, setRestDays] = useState<number[]>(saved?.restDays ?? DEFAULT_REST_DAYS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const limits = endLimits(all, start, exceptId);
  const clash = overlapping(all, start, end, exceptId);
  const restOk = restDays.length < 7;
  const rowsOk = rows.length > 0 && rows.every((r) => r.name.trim() && goalOk(r.goalText));
  const datesOk = start >= today && end >= limits.min && end <= limits.max && !clash;
  const ready = rowsOk && restOk && datesOk;
  const startsNow = start === today;

  const preview = useMemo(
    () =>
      restOk
        ? rows
            .filter((r) => goalOk(r.goalText))
            .map((r) => ({ name: r.name, targets: planTargets(start, end, Number(r.goalText), restDays) }))
        : [],
    [rows, start, end, restDays, restOk],
  );

  const changeStart = (d: string) => {
    setStart(d);
    // Keep the length if it still fits, else the nearest end that does.
    const next = endLimits(all, d, exceptId);
    const want = addDays(d, lengthOf(start, end) - 1);
    setEnd(want < next.min ? next.min : want > next.max ? next.max : want);
  };

  const chooseExercise = async (at: number | null) => {
    const lib = exerciseLibrary();
    const current = at === null ? null : rows[at];
    const picked = await pickOne({
      title: 'Choose exercise',
      items: exercisePickItems().filter((item) => lib.get(item.id)?.measure === 'reps'),
      filters: REGION_FILTERS,
      selected: current?.exerciseId ? [current.exerciseId] : [],
      allowCustom: true,
      note: 'Pick something simple that everyone can do.',
    });
    if (!picked) return;
    const ex = lib.get(picked);
    const chosen = { exerciseId: ex ? ex.id : null, name: ex ? ex.name : picked.trim() };
    setRows((rs) =>
      at === null
        ? [...rs, { key: nextKey.current++, goalText: '', ...chosen }]
        : rs.map((r, i) => (i === at ? { ...r, ...chosen } : r)),
    );
  };

  const toggleRest = (d: number) => setRestDays((r) => (r.includes(d) ? r.filter((x) => x !== d) : [...r, d]));

  const save = async () => {
    if (!ready || !firebaseUser) return;
    const run = async () => {
      setBusy(true);
      setError(null);
      try {
        await saveChallenge(
          {
            id: saved?.id,
            name,
            start,
            end,
            restDays,
            exercises: rows.map((r) => ({ exerciseId: r.exerciseId, name: r.name, goal: Number(r.goalText) })),
          },
          firebaseUser.uid,
        );
        router.back();
      } catch (e: any) {
        setError(errorMessage(e, 'Couldn’t save. Check your internet and try again.'));
        setBusy(false);
      }
    };
    if (startsNow) {
      Alert.alert('It starts today', 'Members start straight away. Once saved, it can’t be changed.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Save', onPress: () => void run() },
      ]);
    } else {
      await run();
    }
  };

  const remove = () => {
    if (!saved) return;
    Alert.alert(`Delete ${challengeTitle(saved)}?`, 'Members won’t see it.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await deleteChallenge(saved.id);
            router.back();
          } catch (e: any) {
            setError(errorMessage(e, 'Couldn’t delete. Check your internet and try again.'));
            setBusy(false);
          }
        },
      },
    ]);
  };

  const days = lengthOf(start, end);
  return (
    <FormScroll
      style={{ backgroundColor: B.background }}
      contentContainerStyle={[cardStyles.content, { paddingBottom: 24 + insets.bottom }]}
    >
      <Stack.Screen options={{ title: saved ? challengeTitle(saved) : 'New challenge' }} />
      <Field
        label="Name (optional)"
        placeholder={rows.length ? namesLine(rows.map((r) => r.name)) : 'e.g. Holiday challenge'}
        value={name}
        onChangeText={setName}
        maxLength={40}
      />

      <SectionHeader title="When" />
      <CardBox>
        <DateField first label="Starts" value={start} onChange={changeStart} min={today} />
        <DateField label="Ends" value={end} onChange={setEnd} min={limits.min} max={limits.max} />
      </CardBox>
      <Text style={cardStyles.muted}>
        {days} days. A challenge lasts 7 to 62 days and can’t run into the next one.
      </Text>
      {clash ? (
        <HelperText type="error">
          These dates overlap {challengeTitle(clash)} ({rangeLabel(clash.start, clash.end)}). Pick other dates.
        </HelperText>
      ) : null}

      <SectionHeader title="Exercises" />
      <CardBox>
        {rows.map((r, i) => (
          <View key={r.key} style={[styles.exRow, i > 0 && styles.exBorder]}>
            <Pressable
              onPress={() => void chooseExercise(i)}
              style={({ pressed }) => [styles.exName, pressed && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityLabel={`${r.name}. Change exercise`}
            >
              <Text style={styles.exText} numberOfLines={2}>
                {r.name}
              </Text>
            </Pressable>
            <Field
              dense
              value={r.goalText}
              placeholder="Reps"
              accessibilityLabel={`Reps of ${r.name}`}
              onChangeText={(t) =>
                setRows((rs) => rs.map((x, j) => (j === i ? { ...x, goalText: t.replace(/[^0-9]/g, '') } : x)))
              }
              keyboardType="number-pad"
              inputMode="numeric"
              maxLength={6}
              error={!!r.goalText && !goalOk(r.goalText)}
              style={styles.goal}
            />
            <IconButton
              icon="close"
              accessibilityLabel={`Remove ${r.name}`}
              onPress={() => setRows((rs) => rs.filter((_, j) => j !== i))}
            />
          </View>
        ))}
        {rows.length < MAX_EXERCISES ? (
          <CardRow
            first={rows.length === 0}
            title={<Text style={styles.add}>+ Add an exercise</Text>}
            onPress={() => void chooseExercise(null)}
            chevron={null}
          />
        ) : null}
      </CardBox>
      <Text style={cardStyles.muted}>Reps for the whole challenge, per exercise. Up to {MAX_EXERCISES}.</Text>

      <SectionHeader title="Rest days" />
      <View style={styles.days} accessibilityRole="none">
        {WEEK.map(([d, label]) => {
          const on = restDays.includes(d);
          return (
            <Pressable
              key={d}
              onPress={() => toggleRest(d)}
              style={({ pressed }) => [styles.day, on && styles.dayOn, pressed && { opacity: 0.7 }]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${label}, rest day`}
            >
              <Text style={[styles.dayText, on && styles.dayTextOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {!restOk ? <HelperText type="error">Leave at least one day to do the reps.</HelperText> : null}

      {preview.length ? (
        <>
          <SectionHeader title="The plan members get" />
          <PlanPreview start={start} exercises={preview} />
        </>
      ) : null}

      {error ? <HelperText type="error">{error}</HelperText> : null}
      <AppButton onPress={() => void save()} disabled={!ready || busy} loading={busy}>
        {saved ? 'Save changes' : 'Save challenge'}
      </AppButton>
      {saved ? (
        <AppButton variant="text" tone="danger" onPress={remove} disabled={busy}>
          Delete this challenge
        </AppButton>
      ) : null}
      <Text style={[cardStyles.muted, { textAlign: 'center' }]}>
        {startsNow
          ? 'It starts today. Once saved, it can’t be changed.'
          : `Members see it on ${shortDate(start)}. Until then you can change or delete it.`}
      </Text>
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  value: { fontSize: 15, fontWeight: '600', color: B.text, maxWidth: 220, textAlign: 'right' },
  add: { fontSize: 16, fontWeight: '600', color: B.goldText },
  exRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 14, paddingVertical: 6 },
  exBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: B.divider },
  exName: { flex: 1, minHeight: TAP, justifyContent: 'center' },
  exText: { fontSize: 16, fontWeight: '600', color: B.text },
  goal: { width: 96, textAlign: 'right' },
  days: { flexDirection: 'row', gap: 4 },
  day: {
    flex: 1,
    minHeight: TAP,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: B.border,
    backgroundColor: B.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayOn: { backgroundColor: B.green, borderColor: B.green },
  dayText: { fontSize: 13, fontWeight: '600', color: B.text },
  dayTextOn: { color: '#FFFFFF' },
});
