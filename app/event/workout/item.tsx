import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip, Icon, Text, TextInput } from 'react-native-paper';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '@/src/components/AppButton';
import { CardBox, CardRow, SectionHeader, cardStyles } from '@/src/components/Cards';
import { ExerciseThumb } from '@/src/components/workout/ExerciseThumb';
import { REGION_LABELS, exerciseLibrary } from '@/src/benchmark/exercises';
import { REGION_FILTERS, exercisePickItems } from '@/src/benchmark/exercisePicker';
import { pickOne } from '@/src/lib/picker';
import { WORKOUT_LIMITS, newWorkoutId, putItem, removeItem, sectionLabel } from '@/src/lib/workout';
import { getWorkoutDraft, setWorkoutDraft } from '@/src/lib/workoutDraft';
import { palette } from '@/src/theme';

/**
 * Edit one exercise of the workout being checked (`itemId`), or add one (no
 * `itemId`; `sectionId` is where it goes). Changes go into the draft on Done;
 * the review screen's Continue saves them.
 */
export default function WorkoutItem() {
  const { id, itemId, sectionId } = useLocalSearchParams<{ id: string; itemId?: string; sectionId?: string }>();
  const insets = useSafeAreaInsets();
  // The draft as this screen opened; it can't change underneath it (the review screen is behind).
  const [draft] = useState(() => getWorkoutDraft(id));
  const found = draft?.sections.flatMap((s) => s.items.map((it) => ({ it, s }))).find((x) => x.it.id === itemId);
  const item = found?.it ?? null;

  const [name, setName] = useState(item?.name ?? '');
  const [exerciseId, setExerciseId] = useState<string | null>(item?.exerciseId ?? null);
  const [dose, setDose] = useState(item?.dose ?? '');
  const [section, setSection] = useState<string | null>(
    found?.s.id ?? sectionId ?? draft?.sections[draft.sections.length - 1]?.id ?? null,
  );

  if (!draft || (itemId && !item)) {
    return (
      <View style={[styles.center, { gap: 8 }]}>
        <Text style={cardStyles.muted}>This workout list was closed.</Text>
        <AppButton variant="text" onPress={() => router.back()}>
          Go back
        </AppButton>
      </View>
    );
  }

  const lib = exerciseLibrary();
  const ex = exerciseId ? lib.get(exerciseId) : null;
  const sections = draft.sections.filter((s) => s.items.length > 0 || s.id === section);

  async function choose() {
    const picked = await pickOne({
      title: 'Choose exercise',
      items: exercisePickItems(),
      filters: REGION_FILTERS,
      selected: exerciseId ? [exerciseId] : [],
      allowCustom: true,
      searchPlaceholder: 'Search, or type a name',
      note: 'Not in the list? Type its name and it’s saved as text.',
    });
    const got = picked?.[0];
    if (!got) return;
    const match = lib.get(got);
    if (match) {
      setExerciseId(match.id);
      setName(match.name);
      if (!dose.trim()) setDose(match.dose);
    } else {
      setExerciseId(null);
      setName(got.trim().slice(0, WORKOUT_LIMITS.name));
    }
  }

  function done() {
    setWorkoutDraft(
      id,
      putItem(getWorkoutDraft(id) ?? draft!, section, {
        id: item?.id ?? newWorkoutId(),
        name: name.trim(),
        dose: dose.trim(),
        exerciseId,
        check: null,
      }),
    );
    router.back();
  }

  function remove() {
    setWorkoutDraft(id, removeItem(getWorkoutDraft(id) ?? draft!, item!.id));
    router.back();
  }

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: item ? 'Edit exercise' : 'Add exercise', headerBackTitle: 'Back' }} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={cardStyles.content}>
        {item?.check ? (
          <View style={styles.warn}>
            <Icon source="alert-circle-outline" size={20} color="#8A3A00" />
            <Text style={styles.warnText}>
              Written as <Text style={{ fontWeight: '700' }}>“{item.check}”</Text>.{' '}
              {item.exerciseId
                ? `We picked the closest match, ${item.name}. Change it if that’s not right.`
                : 'It was hard to read. Check the name and amount.'}
            </Text>
          </View>
        ) : null}

        <SectionHeader title="Exercise" />
        <CardBox>
          <CardRow
            first
            left={<ExerciseThumb exerciseId={exerciseId} size={48} />}
            title={name || 'Choose an exercise'}
            subtitle={
              ex ? `${REGION_LABELS[ex.region]} · from our exercises` : name ? 'Your own, shown as text' : undefined
            }
            right={<Text style={styles.change}>{name ? 'Change' : 'Choose'}</Text>}
            chevron={null}
            onPress={choose}
            accessibilityHint="Opens the exercise search"
          />
        </CardBox>

        <SectionHeader title="How much" />
        <TextInput
          label="Sets and reps"
          value={dose}
          onChangeText={setDose}
          maxLength={WORKOUT_LIMITS.dose}
          placeholder="10 reps, 3×30 sec, 400 m"
        />

        {sections.length > 1 ? (
          <>
            <SectionHeader title="Part of" />
            <View style={styles.chips}>
              {sections.map((s, i) => {
                const on = s.id === section;
                return (
                  <Chip
                    key={s.id}
                    selected={on}
                    showSelectedCheck
                    onPress={() => setSection(s.id)}
                    style={on ? { backgroundColor: palette.primarySoft } : { backgroundColor: palette.surface }}
                    accessibilityState={{ selected: on }}
                  >
                    {sectionLabel(s) || `Part ${i + 1}`}
                  </Chip>
                );
              })}
            </View>
          </>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
        <AppButton onPress={done} disabled={!name.trim()}>
          Done
        </AppButton>
        {item ? (
          <AppButton variant="text" tone="danger" onPress={remove}>
            Remove exercise
          </AppButton>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  warn: { flexDirection: 'row', gap: 10, backgroundColor: '#FEEBC8', borderRadius: 12, padding: 12 },
  warnText: { flex: 1, fontSize: 14, lineHeight: 20, color: '#5C2700' },
  change: { fontSize: 15, fontWeight: '600', color: palette.primary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  footer: { paddingHorizontal: 16, paddingTop: 12, gap: 4, backgroundColor: palette.background },
});
