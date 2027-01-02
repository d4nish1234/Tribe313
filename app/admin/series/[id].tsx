import { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { ActivityIndicator, Dialog, HelperText, Portal, Switch, Text } from 'react-native-paper';
import { Redirect, Stack, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useAuth } from '@/src/contexts/AuthContext';
import { db } from '@/src/firebase/config';
import { geocodeAddress } from '@/src/firebase/fn';
import { useEventSeries } from '@/src/hooks/useEventSeries';
import { useNow } from '@/src/hooks/useEvents';
import { AppButton } from '@/src/components/AppButton';
import { CardBox, CardRow, SectionHeader, cardStyles } from '@/src/components/Cards';
import { DateField, TimeField } from '@/src/components/DateField';
import { Field } from '@/src/components/Field';
import { FormScroll } from '@/src/components/FormScroll';
import { shortDate } from '@/src/lib/dates';
import { errorMessage } from '@/src/lib/errors';
import { eventReady } from '@/src/lib/eventForm';
import { pickOne } from '@/src/lib/picker';
import { describeRepeat, formatTimeOfDay, upcomingOccurrences, type SeriesRule } from '@/src/lib/recurrence';
import {
  choiceFromSeries,
  dateKey,
  fitChoice,
  fromKeys,
  repeatChoices,
  ruleFromForm,
  timeKey,
  type RepeatChoice,
} from '@/src/lib/seriesForm';
import type { EventSeries } from '@/src/types';

/** Create (id = 'new') or edit a recurring event. Opened from the Admin screen. */
export default function SeriesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const { isAdmin } = useAuth();
  const { loading, series } = useEventSeries(isNew ? undefined : id);

  if (!isAdmin) return <Redirect href="/" />;
  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }
  if (!isNew && !series) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <Text style={cardStyles.muted}>This recurring event was deleted.</Text>
        <AppButton variant="text" onPress={() => router.back()}>
          Go back
        </AppButton>
      </View>
    );
  }
  // Keyed so the form starts from the saved series once, not on every live update.
  return <SeriesForm key={series?.id ?? 'new'} series={series} />;
}

function defaultStart(): Date {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7)); // next Saturday
  d.setHours(8, 0, 0, 0);
  return d;
}

function SeriesForm({ series }: { series: EventSeries | null }) {
  const { firebaseUser } = useAuth();
  const insets = useSafeAreaInsets();
  const now = useNow();

  const [title, setTitle] = useState(series?.title ?? '');
  const [description, setDescription] = useState(series?.description ?? '');
  const [label, setLabel] = useState(series?.location.label ?? '');
  const [address, setAddress] = useState(series?.location.address ?? '');
  const [start, setStart] = useState(() =>
    series ? fromKeys(series.startDate, series.timeOfDay) : defaultStart(),
  );
  const [pickedChoice, setChoice] = useState<RepeatChoice>(series ? choiceFromSeries(series) : 'weekly');
  const [hasEnd, setHasEnd] = useState(!!series?.endDate);
  const [end, setEnd] = useState(() =>
    series?.endDate ? fromKeys(series.endDate, '00:00') : new Date(start.getTime() + 90 * 86_400_000),
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const choices = useMemo(() => repeatChoices(start), [start]);
  // A new start date can rule out "last Saturday" (or make it the only monthly option).
  const choice = fitChoice(pickedChoice, choices);

  const skipDates = series?.skipDates;
  const rule: SeriesRule = useMemo(
    () => ruleFromForm({ start, choice, end: hasEnd ? end : null, skipDates }),
    [start, choice, hasEnd, end, skipDates],
  );
  const preview = useMemo(() => upcomingOccurrences(rule, now, 400).slice(0, 3), [rule, now]);

  const pickRepeat = async () => {
    const picked = await pickOne({
      title: 'Repeats',
      items: choices.map((c) => ({ id: c.id, title: c.label })),
      selected: [choice],
    });
    if (picked) setChoice(picked as RepeatChoice);
  };

  const endTooEarly = !!rule.endDate && rule.endDate < rule.startDate;
  const ready = eventReady({ title, address }) && !endTooEarly;

  async function save() {
    setErr(null);
    setBusy(true);
    try {
      let location = series?.location ?? { label: '', address: '', lat: 0, lng: 0 };
      if (!series || address.trim() !== series.location.address) {
        let formatted = address.trim();
        let lat = 0;
        let lng = 0;
        try {
          const res = await geocodeAddress({ address: formatted });
          lat = res.data.lat;
          lng = res.data.lng;
          formatted = res.data.formattedAddress || formatted;
        } catch {
          /* save without coordinates; the map is hidden */
        }
        location = { label: '', address: formatted, lat, lng };
      }
      location = { ...location, label: label.trim() || location.address };

      const data = {
        title: title.trim(),
        description: description.trim(),
        location,
        repeat: rule.repeat,
        startDate: rule.startDate,
        timeOfDay: rule.timeOfDay,
        monthlyWeek: rule.monthlyWeek ?? null,
        endDate: rule.endDate ?? null,
        updatedAt: serverTimestamp(),
      };
      if (series) {
        await updateDoc(doc(db, 'eventSeries', series.id), data);
      } else {
        await addDoc(collection(db, 'eventSeries'), {
          ...data,
          skipDates: [],
          createdBy: firebaseUser!.uid,
          createdAt: serverTimestamp(),
        });
      }
      router.back();
    } catch (e: any) {
      setErr(errorMessage(e, 'Couldn’t save. Check your internet and try again.'));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!series) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'eventSeries', series.id));
      setConfirmDelete(false);
      router.back();
    } catch (e: any) {
      Alert.alert('Couldn’t delete', errorMessage(e, 'Check your internet and try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: series ? 'Recurring event' : 'New recurring event' }} />
      <FormScroll
        contentContainerStyle={[cardStyles.content, { paddingBottom: 40 + insets.bottom }]}
      >
        <Field label="Title" required value={title} onChangeText={setTitle} />
        <Field label="Description (optional)" value={description} onChangeText={setDescription} multiline />
        <Field
          label="Place name (optional)"
          placeholder="e.g. The Rec Center"
          value={label}
          onChangeText={setLabel}
        />
        <Field label="Address" required value={address} onChangeText={setAddress} multiline />

        <SectionHeader title="When (Toronto time)" />
        <CardBox>
          <DateField
            first
            label="First one"
            value={dateKey(start)}
            onChange={(d) => setStart((s) => fromKeys(d, timeKey(s)))}
          />
          <TimeField label="Time" value={timeKey(start)} onChange={(t) => setStart((s) => fromKeys(dateKey(s), t))} />
          <CardRow
            title="Repeats"
            right={<Text style={cardStyles.muted}>{describeRepeat(rule)}</Text>}
            onPress={pickRepeat}
          />
          <CardRow
            title="Has an end date"
            right={
              <Switch
                value={hasEnd}
                onValueChange={setHasEnd}
                accessibilityLabel="Has an end date"
                style={{ alignSelf: 'center' }}
              />
            }
          />
          {hasEnd ? (
            <DateField
              label="Last day"
              value={dateKey(end)}
              onChange={(d) => setEnd(fromKeys(d, '00:00'))}
              min={dateKey(start)}
            />
          ) : null}
        </CardBox>
        <Text style={cardStyles.muted}>
          {preview.length
            ? `Next: ${preview.map((o) => shortDate(o.date)).join(', ')} at ${formatTimeOfDay(rule.timeOfDay)}`
            : 'No dates left to come with these settings.'}
          {'\n'}
          Events appear in the Runs tab 5 weeks ahead. Everyone is notified once when it’s created, and the
          evening before each one.
        </Text>

        {endTooEarly ? <HelperText type="error">The last day is before the first one.</HelperText> : null}
        {err ? <HelperText type="error">{err}</HelperText> : null}
        <AppButton onPress={save} loading={busy} disabled={busy || !ready}>
          {series ? 'Save changes' : 'Create recurring event'}
        </AppButton>
        {series ? (
          <AppButton variant="text" tone="danger" onPress={() => setConfirmDelete(true)} disabled={busy}>
            Delete recurring event
          </AppButton>
        ) : null}
      </FormScroll>

      <Portal>
        <Dialog visible={confirmDelete} onDismiss={() => setConfirmDelete(false)}>
          <Dialog.Title>Delete recurring event?</Dialog.Title>
          <Dialog.Content>
            <Text>
              No more “{series?.title}” events will be added. Upcoming ones nobody has RSVPed to are removed;
              ones with RSVPs stay. Past events aren’t touched.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <AppButton variant="text" onPress={() => setConfirmDelete(false)} disabled={busy}>
              Cancel
            </AppButton>
            <AppButton variant="text" tone="danger" onPress={remove} loading={busy}>
              Delete
            </AppButton>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}
