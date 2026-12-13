import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { router } from 'expo-router';
import { AppButton } from '@/src/components/AppButton';
import { CardBox, CardRow, SectionHeader, cardStyles } from '@/src/components/Cards';
import { ExplainProvider, useExplain } from '@/src/benchmark/components/Explain';
import { howToFor } from '@/src/benchmark/howTo';
import { draftFromSaved, sectionLabel, type WorkoutSection } from '@/src/lib/workout';
import { setWorkoutDraft } from '@/src/lib/workoutDraft';
import { palette } from '@/src/theme';
import type { EventDoc } from '@/src/types';
import { ExerciseThumb } from './ExerciseThumb';

/**
 * A run's workout on its event screen. Members see it only once a coach has
 * saved one (no empty state, no hint). Coaches also get "Add workout" on an
 * upcoming run without one, and Edit on one that has it.
 */
export function RunWorkout({ event, isAdmin, passed }: { event: EventDoc; isAdmin: boolean; passed: boolean }) {
  const sections = event.workout?.sections.filter((s) => s.items.length > 0) ?? [];
  if (sections.length === 0) {
    if (!isAdmin || passed) return null;
    return <AddWorkoutCard eventId={event.id} />;
  }
  return (
    <ExplainProvider>
      <WorkoutList eventId={event.id} sections={sections} canEdit={isAdmin} />
    </ExplainProvider>
  );
}

/** Open the review screen on the saved list (or an empty one). */
function editWorkout(eventId: string, sections: WorkoutSection[]) {
  setWorkoutDraft(eventId, draftFromSaved({ sections }));
  router.push({ pathname: '/event/workout/[id]', params: { id: eventId } });
}

function WorkoutList({
  eventId,
  sections,
  canEdit,
}: {
  eventId: string;
  sections: NonNullable<EventDoc['workout']>['sections'];
  canEdit: boolean;
}) {
  const explain = useExplain();
  return (
    <View style={{ gap: 8 }}>
      <SectionHeader
        title="Workout"
        right={
          canEdit ? (
            <AppButton
              variant="text"
              icon="pencil-outline"
              compact
              onPress={() => editWorkout(eventId, sections)}
              accessibilityLabel="Edit workout"
            >
              Edit
            </AppButton>
          ) : null
        }
      />
      {sections.map((s) => {
        const label = sectionLabel(s);
        return (
          <View key={s.id} style={{ gap: 6 }}>
            {label ? <Text style={styles.part}>{label}</Text> : null}
            <CardBox>
              {s.items.map((it, i) => {
                const howTo = it.exerciseId ? howToFor(it.exerciseId) : null;
                return (
                  <CardRow
                    key={it.id}
                    first={i === 0}
                    left={<ExerciseThumb exerciseId={it.exerciseId} />}
                    title={it.name}
                    right={it.dose ? <Text style={styles.dose}>{it.dose}</Text> : null}
                    onPress={howTo ? () => explain(howTo) : undefined}
                    accessibilityHint={howTo ? 'Shows how to do it' : undefined}
                  />
                );
              })}
            </CardBox>
          </View>
        );
      })}
    </View>
  );
}

/** Coaches only: the empty Workout section with the ways to add one. */
function AddWorkoutCard({ eventId }: { eventId: string }) {
  const open = (mode: 'text' | 'photos') =>
    router.push({ pathname: '/event/workout/add', params: { id: eventId, mode } });
  return (
    <View style={{ gap: 8 }}>
      <SectionHeader title="Workout" />
      <CardBox style={{ paddingVertical: 14, gap: 12 }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={styles.badge}>
            <Icon source="dumbbell" size={22} color={palette.primary} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.title}>No workout yet</Text>
            <Text style={[cardStyles.muted, { fontSize: 14, lineHeight: 20 }]}>
              Paste the text or take a photo of the whiteboard. We’ll turn it into a list you can check. Members
              won’t see anything until you save it.
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <AppButton variant="secondary" icon="text" style={{ flex: 1 }} onPress={() => open('text')}>
            Type or paste
          </AppButton>
          <AppButton variant="secondary" icon="camera-outline" style={{ flex: 1 }} onPress={() => open('photos')}>
            Photos
          </AppButton>
        </View>
        <AppButton
          variant="text"
          compact
          onPress={() => editWorkout(eventId, [])}
        >
          Or add exercises yourself
        </AppButton>
      </CardBox>
    </View>
  );
}

const styles = StyleSheet.create({
  part: {
    fontSize: 12,
    fontWeight: '700',
    color: palette.goldText,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingLeft: 4,
  },
  dose: { fontSize: 15, color: '#44483F' },
  badge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: palette.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 16, fontWeight: '600', color: palette.text },
});
