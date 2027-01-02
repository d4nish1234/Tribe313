import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { doc, updateDoc } from 'firebase/firestore';
import { useMembers } from '@/src/hooks/useMembers';
import { approveUser } from '@/src/firebase/fn';
import { db } from '@/src/firebase/config';
import { CardBox, CardRow, SectionHeader, cardStyles } from '@/src/components/Cards';
import { AppButton } from '@/src/components/AppButton';
import { ApproveSheet } from '@/src/components/admin/AccessSheet';
import { errorMessage } from '@/src/lib/errors';
import type { Access } from '@/src/lib/access';
import type { AppUser } from '@/src/types';

/** People waiting to join, and the ones not approved (with Restore). Part of the Admin screen. */
export function ApprovalsSection() {
  const { loading, members } = useMembers(true);
  const [busy, setBusy] = useState<string | null>(null);

  const pending = members.filter((m) => m.status === 'pending' && m.emailVerified === true);
  const dismissed = members.filter((m) => m.status === 'dismissed');

  const [approving, setApproving] = useState<AppUser | null>(null);

  // What they can use is saved first, so they never see a tab they shouldn't.
  async function approve(user: AppUser, access: Access) {
    setBusy(user.uid);
    try {
      await updateDoc(doc(db, 'users', user.uid), { access });
      await approveUser({ uid: user.uid });
      setApproving(null);
    } catch (e: any) {
      Alert.alert('Couldn’t approve', errorMessage(e, 'Check your internet and try again.'));
    } finally {
      setBusy(null);
    }
  }

  async function dismiss(uid: string) {
    setBusy(uid);
    try {
      await updateDoc(doc(db, 'users', uid), { status: 'dismissed' });
    } catch (e: any) {
      Alert.alert('Couldn’t dismiss', errorMessage(e, 'Check your internet and try again.'));
    } finally {
      setBusy(null);
    }
  }

  async function restore(uid: string) {
    setBusy(uid);
    try {
      await updateDoc(doc(db, 'users', uid), { status: 'pending' });
    } catch (e: any) {
      Alert.alert('Couldn’t restore', errorMessage(e, 'Check your internet and try again.'));
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <SectionHeader
        title={pending.length ? `Waiting for approval · ${pending.length}` : 'Waiting for approval'}
      />
      {loading ? (
        <ActivityIndicator style={{ marginVertical: 12 }} />
      ) : pending.length === 0 ? (
        <Text style={cardStyles.muted}>No pending members.</Text>
      ) : (
        <CardBox>
          {pending.map((item, i) => (
            <CardRow
              key={item.uid}
              first={i === 0}
              title={`${item.firstName} ${item.lastName}`}
              subtitle={
                <>
                  <Text style={cardStyles.muted} selectable>
                    {item.email}
                  </Text>
                  <View style={styles.actions}>
                    <AppButton
                      variant="secondary"
                      style={styles.action}
                      onPress={() => dismiss(item.uid)}
                      disabled={busy === item.uid}
                    >
                      Dismiss
                    </AppButton>
                    <AppButton
                      style={styles.action}
                      onPress={() => setApproving(item)}
                      loading={busy === item.uid}
                    >
                      Approve
                    </AppButton>
                  </View>
                </>
              }
            />
          ))}
        </CardBox>
      )}

      {dismissed.length > 0 && (
        <>
          <SectionHeader title="Not approved" />
          <CardBox>
            {dismissed.map((item, i) => (
              <CardRow
                key={item.uid}
                first={i === 0}
                dim
                title={`${item.firstName} ${item.lastName}`}
                subtitle={item.email}
                right={
                  <AppButton variant="text" onPress={() => restore(item.uid)} loading={busy === item.uid}>
                    Restore
                  </AppButton>
                }
              />
            ))}
          </CardBox>
        </>
      )}
      <ApproveSheet user={approving} onClose={() => setApproving(null)} onApprove={approve} />
    </>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  action: { flex: 1 },
});
