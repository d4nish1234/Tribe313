import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, Switch, Text } from 'react-native-paper';
import { BottomSheet } from '@/src/benchmark/components/BottomSheet';
import { B } from '@/src/benchmark/theme';
import { AppButton } from '@/src/components/AppButton';
import { ACCESS_KEYS, ACCESS_LABELS, accessOf, type Access, type AccessKey } from '@/src/lib/access';
import { setAccess } from '@/src/firebase/access';
import type { AppUser } from '@/src/types';

/** The two switches, each with what it turns on. */
export function AccessSwitches({ value, onChange }: { value: Access; onChange: (key: AccessKey, on: boolean) => void }) {
  return (
    <View>
      {ACCESS_KEYS.map((key) => (
        <View key={key} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{ACCESS_LABELS[key].title}</Text>
            <Text style={styles.body}>{ACCESS_LABELS[key].body}</Text>
          </View>
          <Switch
            value={value[key]}
            onValueChange={(on) => onChange(key, on)}
            accessibilityLabel={ACCESS_LABELS[key].title}
          />
        </View>
      ))}
    </View>
  );
}

/**
 * What one member can use: Members tab › ⋮ › Access. Each switch saves
 * straight away. Turning one off only hides it; nothing is deleted.
 */
export function AccessSheet({ user, onClose }: { user: AppUser | null; onClose: () => void }) {
  // Keep the last member while the sheet slides away.
  const [shown, setShown] = useState(user);
  if (user && user !== shown) setShown(user);
  const [error, setError] = useState<string | null>(null);
  const live = accessOf(user ?? shown);

  const change = (key: AccessKey, on: boolean) => {
    if (!shown) return;
    setError(null);
    setAccess(shown.uid, key, on).catch(() => setError('Couldn’t save. Check your connection and try again.'));
  };

  return (
    <BottomSheet
      visible={!!user}
      onClose={onClose}
      title={shown ? `${shown.firstName} ${shown.lastName}` : ''}
      subtitle={shown ? `What ${shown.firstName} can use in the app. Changes save straight away.` : null}
      scroll={false}
    >
      <AccessSwitches value={live} onChange={change} />
      {error ? <HelperText type="error">{error}</HelperText> : null}
      <Text style={styles.note}>Turning something off hides it; their reps and benchmarks come back if you turn it on again.</Text>
    </BottomSheet>
  );
}

/** Approving someone new: choose what they can use first (both on). */
export function ApproveSheet({
  user,
  onClose,
  onApprove,
}: {
  user: AppUser | null;
  onClose: () => void;
  onApprove: (user: AppUser, access: Access) => Promise<void>;
}) {
  const [shown, setShown] = useState(user);
  const [value, setValue] = useState<Access>({ benchmark: true, challenge: true });
  const [busy, setBusy] = useState(false);
  // Someone new: start again from both on. The last one stays while the sheet slides away.
  if (user && user.uid !== shown?.uid) {
    setShown(user);
    setValue({ benchmark: true, challenge: true });
    setBusy(false);
  }

  return (
    <BottomSheet
      visible={!!user}
      onClose={onClose}
      title={shown ? `Approve ${shown.firstName} ${shown.lastName}?` : ''}
      subtitle={shown ? `Choose what ${shown.firstName} can use. You can change it any time from Members.` : null}
      scroll={false}
      footer={
        <View style={styles.buttons}>
          <AppButton variant="secondary" style={{ flex: 1 }} onPress={onClose} disabled={busy}>
            Cancel
          </AppButton>
          <AppButton
            style={{ flex: 1 }}
            loading={busy}
            disabled={busy}
            onPress={async () => {
              if (!shown) return;
              setBusy(true);
              try {
                await onApprove(shown, value);
              } finally {
                setBusy(false);
              }
            }}
          >
            Approve
          </AppButton>
        </View>
      }
    >
      <AccessSwitches value={value} onChange={(key, on) => setValue((v) => ({ ...v, [key]: on }))} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: B.divider,
  },
  title: { fontSize: 16, fontWeight: '600', color: B.text },
  body: { fontSize: 13, lineHeight: 18, color: B.muted, marginTop: 2 },
  note: { fontSize: 13, lineHeight: 18, color: B.muted, marginTop: 8 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 12 },
});
