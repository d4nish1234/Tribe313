import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, Text } from 'react-native-paper';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { auth, db } from '@/src/firebase/config';
import { AuthScreen } from '@/src/components/AuthScreen';
import { AppButton } from '@/src/components/AppButton';
import { useSignOut } from '@/src/hooks/useSignOut';
import { TermsChecks, WaiverLink } from '@/src/components/TermsChecks';
import { WAIVER_SUMMARY, termsAcceptance } from '@/src/lib/terms';
import { palette } from '@/src/theme';

/**
 * Shown by the auth gate to anyone who hasn't agreed to the current waiver
 * (members from before it existed, or after TERMS_VERSION goes up). Agreeing
 * updates the user doc; the gate sees the new version and moves them on, so
 * there's no navigation here.
 */
export default function Terms() {
  const signOut = useSignOut();
  const [adult, setAdult] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function agree() {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setErr(null);
    setBusy(true);
    try {
      await updateDoc(doc(db, 'users', uid), { ...termsAcceptance(serverTimestamp()), updatedAt: serverTimestamp() });
    } catch (e) {
      console.warn('[terms] save failed:', e);
      setErr('Couldn’t save that. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScreen
      title="Before you continue"
      subtitle="We’ve added a waiver for everyone in 313 Tribe. Please read it and agree to keep going."
      footer={
        <AppButton variant="text" onPress={signOut} tone="onDark">
          Sign out
        </AppButton>
      }
    >
      <View style={styles.summary}>
        {WAIVER_SUMMARY.map((line) => (
          <View key={line} style={styles.point}>
            <View style={styles.dot} />
            <Text style={styles.pointText}>{line}</Text>
          </View>
        ))}
      </View>
      <WaiverLink label="Read the full Waiver and Terms" />
      <TermsChecks adult={adult} agreed={agreed} onAdult={setAdult} onAgreed={setAgreed} showLink={false} />
      {err ? <HelperText type="error">{err}</HelperText> : null}
      <AppButton onPress={agree} loading={busy} disabled={!adult || !agreed || busy}>
        Continue
      </AppButton>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  summary: { backgroundColor: palette.primarySoft, borderRadius: 12, padding: 14, gap: 10 },
  point: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: palette.primary, marginTop: 8 },
  pointText: { flex: 1, fontSize: 14, lineHeight: 20, color: palette.text },
});
