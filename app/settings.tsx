import { useEffect, useState } from 'react';
import { Keyboard, Linking, View } from 'react-native';
import { ActivityIndicator, Dialog, HelperText, Portal, Snackbar, Switch, Text } from 'react-native-paper';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  signOut,
} from 'firebase/auth';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useAuth } from '@/src/contexts/AuthContext';
import { auth, db } from '@/src/firebase/config';
import { geocodeAddress, selfDeleteAccount } from '@/src/firebase/fn';
import { savePrivate } from '@/src/firebase/privateProfile';
import { useSignOut } from '@/src/hooks/useSignOut';
import { AppVersion } from '@/src/components/AppVersion';
import { DangerZone } from '@/src/components/DangerZone';
import { Field } from '@/src/components/Field';
import { FormDialog } from '@/src/components/FormDialog';
import { FormScroll } from '@/src/components/FormScroll';
import { AppButton } from '@/src/components/AppButton';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CardBox, CardRow, SectionHeader, cardStyles } from '@/src/components/Cards';
import { shortDate } from '@/src/lib/dates';
import { errorMessage } from '@/src/lib/errors';
import { PRIVACY_URL } from '@/src/lib/terms';
import { palette } from '@/src/theme';

export default function Settings() {
  const { appUser, firebaseUser } = useAuth();
  const insets = useSafeAreaInsets();
  const leave = useSignOut();
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);
  const [snack, setSnack] = useState<string | null>(null);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  useEffect(() => {
    if (!appUser) return;
    setFirst(appUser.firstName ?? '');
    setLast(appUser.lastName ?? '');
  }, [appUser?.uid]);
  // On their own: private details load separately, and can arrive after the rest.
  useEffect(() => setPhone(appUser?.phone ?? ''), [appUser?.phone]);
  useEffect(() => setAddress(appUser?.address ?? ''), [appUser?.address]);

  if (!appUser || !firebaseUser) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  const changed =
    first.trim() !== (appUser.firstName ?? '') ||
    last.trim() !== (appUser.lastName ?? '') ||
    phone.trim() !== (appUser.phone ?? '') ||
    address.trim() !== (appUser.address ?? '');
  const ready = !!first.trim() && !!last.trim();

  /** The switches save straight away; the live profile moves them, and moves them back if it's refused. */
  function flip(field: 'notificationsEnabled' | 'shareLocation', on: boolean) {
    const uid = firebaseUser!.uid;
    const home = appUser?.addressGeo ?? null;
    // Sharing puts your pin on the profile members can read; turning it off takes it away again.
    const saved =
      field === 'shareLocation'
        ? savePrivate(uid, { addressGeo: home }, { shareLocation: on, addressGeo: on ? home : null })
        : updateDoc(doc(db, 'users', uid), { [field]: on, updatedAt: serverTimestamp() });
    saved.catch((e) => setSnack(errorMessage(e, 'Couldn’t save that. Check your internet and try again.')));
  }

  async function save() {
    Keyboard.dismiss(); // or it would cover the “Saved” note
    setSaving(true);
    try {
      const home = address.trim();
      let geo = appUser?.addressGeo ?? null;
      // A new address never keeps the old one's pin, even if the lookup fails.
      if (!home || home !== appUser?.address) geo = null;
      if (home && !geo) {
        geo = await geocodeAddress({ address: home })
          .then((r) => ({ lat: r.data.lat, lng: r.data.lng }))
          .catch(() => null);
      }
      await savePrivate(
        firebaseUser!.uid,
        { phone: phone.trim() || null, address: home || null, addressGeo: geo },
        { firstName: first.trim(), lastName: last.trim(), addressGeo: appUser?.shareLocation ? geo : null },
      );
      setSnack(home && !geo ? 'Saved, but we couldn’t find that address on the map.' : 'Saved');
    } catch (e) {
      setSnack(errorMessage(e, 'Couldn’t save. Check your internet and try again.'));
    } finally {
      setSaving(false);
    }
  }

  async function performDelete() {
    setDeleteErr(null);
    setDeleting(true);
    try {
      const cred = EmailAuthProvider.credential(firebaseUser!.email!, password);
      await reauthenticateWithCredential(firebaseUser!, cred);
      await selfDeleteAccount();
      // callable deletes auth user; sign out for cleanliness
      await signOut(auth);
    } catch (e) {
      setDeleteErr(deleteError(e));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <FormScroll contentContainerStyle={[cardStyles.content, { paddingBottom: 24 + insets.bottom }]}>
      <SectionHeader title="Profile" />
      <Field label="Email" value={firebaseUser.email ?? ''} disabled />
      <Field label="First name" required value={first} onChangeText={setFirst} maxLength={100} />
      <Field label="Last name" required value={last} onChangeText={setLast} maxLength={100} />
      <Field label="Phone (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={40} />
      <Field label="Home address (optional)" value={address} onChangeText={setAddress} multiline maxLength={500} />
      <AppButton onPress={save} loading={saving} disabled={saving || !changed || !ready}>
        {changed ? 'Save changes' : 'No changes'}
      </AppButton>

      <SectionHeader title="Notifications and privacy" />
      <CardBox>
        <CardRow
          first
          title="Push notifications"
          subtitle={<Text style={cardStyles.muted}>Get pinged about new events, rides, and approvals.</Text>}
          right={
            <Switch
              value={appUser.notificationsEnabled ?? true}
              onValueChange={(on) => flip('notificationsEnabled', on)}
              accessibilityLabel="Push notifications"
              style={{ alignSelf: 'center' }}
            />
          }
        />
        <CardRow
          title="Share home location"
          subtitle={
            <Text style={cardStyles.muted}>
              Other members will see a pin at your home address on the members and event maps.
            </Text>
          }
          right={
            <Switch
              value={appUser.shareLocation ?? false}
              onValueChange={(on) => flip('shareLocation', on)}
              accessibilityLabel="Share home location"
              style={{ alignSelf: 'center' }}
            />
          }
        />
      </CardBox>
      <Text style={cardStyles.muted}>Switches save straight away.</Text>

      <SectionHeader title="About" />
      <CardBox>
        <CardRow
          first
          left={<Ionicons name="shield-checkmark-outline" size={22} color={palette.primary} />}
          title="Waiver and Terms"
          subtitle={
            appUser.termsAcceptedAt?.toDate
              ? `You agreed on ${shortDate(appUser.termsAcceptedAt.toDate(), true)}`
              : undefined
          }
          onPress={() => router.push('/waiver')}
        />
        <CardRow
          left={<Ionicons name="lock-closed-outline" size={22} color={palette.primary} />}
          title="Privacy policy"
          onPress={() => Linking.openURL(PRIVACY_URL)}
          accessibilityRole="link"
        />
      </CardBox>

      <AppButton variant="text" onPress={leave}>
        Sign out
      </AppButton>

      <DangerZone>
        <Text>Permanently delete your 313 Tribe account and profile.</Text>
        <AppButton variant="secondary" tone="danger" onPress={() => setConfirmDelete(true)}>
          Delete my account
        </AppButton>
      </DangerZone>

      <AppVersion />

      <Portal>
        <FormDialog visible={confirmDelete} onDismiss={() => setConfirmDelete(false)}>
          <Dialog.Title>Delete account</Dialog.Title>
          <Dialog.Content style={{ gap: 8 }}>
            <Text>Enter your password to confirm. This cannot be undone.</Text>
            <Field label="Password" required value={password} onChangeText={setPassword} secureTextEntry />
            {deleteErr ? <HelperText type="error">{deleteErr}</HelperText> : null}
          </Dialog.Content>
          <Dialog.Actions>
            <AppButton variant="text" onPress={() => setConfirmDelete(false)} disabled={deleting}>
              Cancel
            </AppButton>
            <AppButton variant="text" onPress={performDelete} loading={deleting} disabled={!password || deleting} tone="danger">
              Delete
            </AppButton>
          </Dialog.Actions>
        </FormDialog>
        {/* In the Portal so it shows at the bottom of the screen, not of the page. */}
        <Snackbar visible={!!snack} onDismiss={() => setSnack(null)} duration={3000}>
          {snack}
        </Snackbar>
      </Portal>

    </FormScroll>
  );
}

/** Deleting asks for the password first, so a wrong one needs its own words (there's no email to get wrong). */
function deleteError(e: unknown): string {
  const code = (e as { code?: string } | null)?.code;
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') return 'That password isn’t right. Try again.';
  return errorMessage(e, 'Couldn’t delete your account. Check your internet and try again.');
}
