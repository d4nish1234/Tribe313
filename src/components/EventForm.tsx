import { useMemo, useState } from 'react';
import { HelperText, Text } from 'react-native-paper';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Timestamp, addDoc, collection, deleteField, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useAuth } from '@/src/contexts/AuthContext';
import { db } from '@/src/firebase/config';
import { geocodeAddress } from '@/src/firebase/fn';
import { AppButton } from '@/src/components/AppButton';
import { CardBox, cardStyles } from '@/src/components/Cards';
import { DateField, TimeField } from '@/src/components/DateField';
import { Field } from '@/src/components/Field';
import { FormScroll } from '@/src/components/FormScroll';
import {
  addressChanged,
  defaultEventStart,
  eventChanges,
  eventReady,
  formFromEvent,
  locationToSave,
  type EditableEvent,
} from '@/src/lib/eventForm';
import { errorMessage } from '@/src/lib/errors';
import { dateKey, fromKeys, timeKey } from '@/src/lib/seriesForm';
import type { EventDoc } from '@/src/types';

const toEditable = (e: EventDoc): EditableEvent => ({
  title: e.title,
  description: e.description,
  location: e.location,
  startsAt: e.startsAt.toMillis(),
});

/**
 * Create (`event` null) or edit a one-off event. Starts from the event as it
 * was when opened; key it by event id so live updates don't reset what the
 * admin is typing. Recurring dates are edited through their series instead
 * (see `editTarget` in src/lib/eventForm.ts).
 */
export function EventForm({ event }: { event: EventDoc | null }) {
  const { firebaseUser } = useAuth();
  const insets = useSafeAreaInsets();
  const before = useMemo(() => (event ? toEditable(event) : null), [event]);
  const start = before ? formFromEvent(before) : null;

  const [title, setTitle] = useState(start?.title ?? '');
  const [description, setDescription] = useState(start?.description ?? '');
  const [label, setLabel] = useState(start?.label ?? '');
  const [address, setAddress] = useState(start?.address ?? '');
  const [when, setWhen] = useState(() => new Date(start?.startsAt ?? defaultEventStart(Date.now())));
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const values = { title, description, label, address, startsAt: when.getTime() };
  // Nothing to save until something changes (the address check covers a new address).
  const dirty = !before || eventChanges(before, values, locationToSave(before, values, null)).any;

  const ready = eventReady(values);

  async function save() {
    setErr(null);
    setBusy(true);
    try {
      let found: { lat: number; lng: number; formattedAddress?: string } | null = null;
      if (addressChanged(before, values)) {
        try {
          found = (await geocodeAddress({ address: values.address.trim() })).data;
        } catch {
          /* save without coordinates; the map is hidden */
        }
      }
      const location = locationToSave(before, values, found);

      if (event && before) {
        const { fields, timeChanged } = eventChanges(before, values, location);
        await updateDoc(doc(db, 'events', event.id), {
          ...fields,
          ...(timeChanged
            ? // A moved event gets its evening-before reminder for the new date.
              { startsAt: Timestamp.fromDate(when), reminderSentAt: deleteField() }
            : {}),
          updatedAt: serverTimestamp(),
        });
      } else {
        await addDoc(collection(db, 'events'), {
          title: values.title.trim(),
          description: values.description.trim(),
          location,
          startsAt: Timestamp.fromDate(when),
          createdBy: firebaseUser!.uid,
          createdAt: serverTimestamp(),
        });
      }
      router.back();
    } catch (e: any) {
      setErr(
        e?.code === 'not-found'
          ? 'This event was deleted.'
          : errorMessage(e, 'Couldn’t save the event. Check your internet and try again.'),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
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

      <CardBox>
        <DateField
          first
          label="Date"
          value={dateKey(when)}
          onChange={(d) => setWhen((w) => fromKeys(d, timeKey(w)))}
        />
        <TimeField label="Time" value={timeKey(when)} onChange={(t) => setWhen((w) => fromKeys(dateKey(w), t))} />
      </CardBox>
      {event && when.getTime() !== before?.startsAt ? (
        <Text style={cardStyles.muted}>
          People who already RSVPed aren’t told about the new time; the evening-before reminder will use it.
        </Text>
      ) : null}

      {err ? <HelperText type="error">{err}</HelperText> : null}
      <AppButton onPress={save} loading={busy} disabled={busy || !dirty || !ready}>
        {event ? (dirty ? 'Save changes' : 'No changes') : 'Create event'}
      </AppButton>
    </FormScroll>
  );
}
