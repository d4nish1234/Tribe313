import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Dialog, HelperText, IconButton, Portal, Text } from 'react-native-paper';
import { Stack, router, useLocalSearchParams, useNavigation, usePreventRemove } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NavigationProp, ParamListBase } from 'expo-router/react-navigation';
import { deleteField, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useAuth } from '@/src/contexts/AuthContext';
import { db } from '@/src/firebase/config';
import { useEvent } from '@/src/hooks/useEvents';
import { AppButton } from '@/src/components/AppButton';
import { CardBox, CardRow, SectionHeader, cardStyles } from '@/src/components/Cards';
import { ExerciseThumb } from '@/src/components/workout/ExerciseThumb';
import {
  draftFromSaved,
  removeItem,
  sameWorkout,
  sectionLabel,
  toSaved,
  workoutCounts,
  type ReadItem,
} from '@/src/lib/workout';
import { setWorkoutDraft, useWorkoutDraft } from '@/src/lib/workoutDraft';
import { errorMessage } from '@/src/lib/errors';
import { palette } from '@/src/theme';

/**
 * Check and edit a run's workout before it's saved. Opened after a read
 * (`from=draft`: the list the reader made) or from the run's Edit link, which
 * puts the saved list in the draft first (`editWorkout`). Nothing reaches
 * Firestore until Continue.
 */
export default function ReviewWorkout() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const { isAdmin, firebaseUser } = useAuth();
  const { event, loading } = useEvent(id);
  const draft = useWorkoutDraft(id);
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const insets = useSafeAreaInsets();
  const fromRead = from === 'draft';

  // What Continue compares with: the list as it's saved now.
  const baseline = useMemo(() => draftFromSaved(event?.workout), [event?.workout]);

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState<null | (() => void)>(null);
  /** Saved, or thrown away on purpose: nothing left to ask about. */
  const [settled, setSettled] = useState<null | 'saved' | 'discarded'>(null);

  const dirty = !!draft && (fromRead || !sameWorkout(draft, baseline));

  // Back with unsaved changes asks first.
  usePreventRemove(dirty && !settled, ({ repeat }) => {
    setConfirmLeave(() => () => {
      setSettled('discarded');
      repeat();
    });
  });
  // After a save, leave on the next render, once the guard above is off.
  useEffect(() => {
    if (settled === 'saved') router.back();
  }, [settled]);
  // However the screen is left, the draft goes with it. The event comes just
  // after the cleanup, so stop listening a moment later.
  useEffect(() => {
    const stop = navigation.addListener('removed', () => setWorkoutDraft(id, null));
    return () => queueMicrotask(stop);
  }, [navigation, id]);

  if (!isAdmin) {
    return (
      <View style={styles.center}>
        <Text>Coaches only.</Text>
      </View>
    );
  }
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }
  if (!draft) {
    // The list lives in memory; it's gone after the app restarts.
    return (
      <View style={[styles.center, { gap: 8 }]}>
        <Text style={cardStyles.muted}>This workout list was closed.</Text>
        <AppButton variant="text" onPress={() => router.back()}>
          Go back
        </AppButton>
      </View>
    );
  }
  if (!event) {
    return (
      <View style={[styles.center, { gap: 8 }]}>
        <Text style={cardStyles.muted}>This event was deleted.</Text>
        <AppButton variant="text" onPress={() => router.back()}>
          Go back
        </AppButton>
      </View>
    );
  }

  const counts = workoutCounts(draft);
  const hadSaved = !!event.workout;
  const empty = counts.total === 0;

  async function save() {
    setErr(null);
    if (!dirty) {
      router.back();
      return;
    }
    const saved = toSaved(draft!);
    setBusy(true);
    try {
      await updateDoc(doc(db, 'events', id), {
        workout: saved ? { ...saved, updatedAt: serverTimestamp(), updatedBy: firebaseUser!.uid } : deleteField(),
      });
      setSettled('saved');
    } catch (e: any) {
      setErr(
        e?.code === 'not-found'
          ? 'This event was deleted.'
          : errorMessage(e, 'Couldn’t save the workout. Check your internet and try again.'),
      );
    } finally {
      setBusy(false);
    }
  }

  const openItem = (item: ReadItem | null, sectionId: string | null) =>
    router.push({
      pathname: '/event/workout/item',
      params: { id, ...(item ? { itemId: item.id } : {}), ...(sectionId ? { sectionId } : {}) },
    });

  const summary = [
    counts.toCheck ? `${counts.toCheck} to check` : null,
    counts.textOnly ? `${counts.textOnly} saved as text (not in our exercises)` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: fromRead ? 'Check the workout' : 'Edit workout' }} />
      <ScrollView contentContainerStyle={cardStyles.content}>
        {empty ? (
          <View style={styles.banner}>
            <Text style={styles.bannerTitle}>No exercises yet</Text>
            <Text style={styles.bannerText}>
              Add them one by one, or read them from text or photos.
              {hadSaved ? ' Continue with an empty list removes the workout from this run.' : ''}
            </Text>
          </View>
        ) : (
          <View style={styles.banner} accessible>
            <Text style={styles.bannerTitle}>
              {counts.total === 1 ? '1 exercise' : `${counts.total} exercises`}
            </Text>
            <Text style={styles.bannerText}>{summary || 'All matched to our exercises.'}</Text>
          </View>
        )}

        {draft.sections.map((s) => {
          const label = sectionLabel(s);
          if (s.items.length === 0) return null;
          return (
            <View key={s.id} style={{ gap: 8 }}>
              {label ? <SectionHeader title={label} /> : null}
              <CardBox>
                {s.items.map((it, i) => (
                  <CardRow
                    key={it.id}
                    first={i === 0}
                    left={<ExerciseThumb exerciseId={it.exerciseId} />}
                    title={
                      <View style={styles.titleRow}>
                        <Text style={styles.name}>{it.name}</Text>
                        {it.check ? (
                          <Text style={[styles.tag, styles.tagCheck]}>Check this</Text>
                        ) : !it.exerciseId ? (
                          <Text style={[styles.tag, styles.tagText]}>Text only</Text>
                        ) : null}
                      </View>
                    }
                    subtitle={
                      <View>
                        {it.dose ? <Text style={styles.dose}>{it.dose}</Text> : null}
                        {it.check ? <Text style={styles.written}>Written as “{it.check}”</Text> : null}
                      </View>
                    }
                    right={
                      <View style={{ flexDirection: 'row' }}>
                        <IconButton
                          icon="pencil-outline"
                          iconColor={palette.primary}
                          accessibilityLabel={`Edit ${it.name}`}
                          onPress={() => openItem(it, s.id)}
                          style={styles.iconBtn}
                        />
                        <IconButton
                          icon="trash-can-outline"
                          iconColor={palette.danger}
                          accessibilityLabel={`Remove ${it.name}`}
                          onPress={() => setWorkoutDraft(id, removeItem(draft, it.id))}
                          style={styles.iconBtn}
                        />
                      </View>
                    }
                  />
                ))}
              </CardBox>
            </View>
          );
        })}

        <AppButton variant="secondary" icon="plus" onPress={() => openItem(null, null)}>
          Add exercise
        </AppButton>
        <AppButton
          variant="text"
          onPress={() =>
            router.push({ pathname: '/event/workout/add', params: { id, mode: 'text', append: '1' } })
          }
        >
          Read more photos or text
        </AppButton>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
        {err ? <HelperText type="error">{err}</HelperText> : null}
        <AppButton
          onPress={save}
          loading={busy}
          disabled={busy || (empty && !hadSaved)}
          tone={empty && hadSaved ? 'danger' : undefined}
        >
          {empty && hadSaved ? 'Remove workout' : 'Continue'}
        </AppButton>
      </View>

      <Portal>
        <Dialog visible={!!confirmLeave} onDismiss={() => setConfirmLeave(null)}>
          <Dialog.Title>Discard this workout?</Dialog.Title>
          <Dialog.Content>
            <Text>{fromRead ? 'The list hasn’t been saved yet.' : 'Your changes haven’t been saved.'}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <AppButton variant="text" onPress={() => setConfirmLeave(null)}>
              Keep editing
            </AppButton>
            <AppButton
              variant="text"
              tone="danger"
              onPress={() => {
                const go = confirmLeave;
                setConfirmLeave(null);
                go?.();
              }}
            >
              Discard
            </AppButton>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  banner: { backgroundColor: palette.primarySoft, borderRadius: 12, padding: 14, gap: 2 },
  bannerTitle: { fontSize: 15, fontWeight: '600', color: '#14281C' },
  bannerText: { fontSize: 13, color: '#2F4A39', lineHeight: 18 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  name: { fontSize: 16, fontWeight: '600', color: palette.text },
  tag: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  tagCheck: { color: '#8A3A00', backgroundColor: '#FEEBC8' },
  tagText: { color: '#6E5822', backgroundColor: palette.secondarySoft },
  dose: { fontSize: 14, color: '#44483F' },
  written: { fontSize: 13, color: '#8A3A00' },
  iconBtn: { margin: 0 },
  footer: { paddingHorizontal: 16, paddingTop: 12, backgroundColor: palette.background },
});
