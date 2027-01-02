import { useState } from 'react';
import { View } from 'react-native';
import { HelperText, TextInput } from 'react-native-paper';
import { router } from 'expo-router';
import { createUserWithEmailAndPassword, sendEmailVerification, updateProfile } from 'firebase/auth';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '@/src/firebase/config';
import { AuthScreen } from '@/src/components/AuthScreen';
import { authErrorMessage } from '@/src/lib/authErrors';
import { Field } from '@/src/components/Field';
import { AppButton } from '@/src/components/AppButton';
import { TermsChecks } from '@/src/components/TermsChecks';
import { termsAcceptance } from '@/src/lib/terms';

export default function Signup() {
  const [firstName, setFirst] = useState('');
  const [lastName, setLast] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [adult, setAdult] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ready = !!firstName.trim() && !!lastName.trim() && !!email.trim() && password.length >= 6 && adult && agreed;

  async function submit() {
    setErr(null);
    setBusy(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: `${firstName} ${lastName}`.trim() });
      const ref = doc(db, 'users', cred.user.uid);
      const mine = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        // If this write doesn't land, the auth gate asks again on the one-time screen.
        ...termsAcceptance(serverTimestamp()),
        updatedAt: serverTimestamp(),
      };
      // The onUserCreate function makes this doc too, and either can be first.
      // The rules refuse the rest of these fields once it exists, so then only
      // add what the server can't know.
      await setDoc(
        ref,
        {
          ...mine,
          status: 'pending',
          isAdmin: false,
          shareLocation: false,
          notificationsEnabled: true,
          badges: [],
          attendedEventIds: [],
          missedEventCount: 0,
          createdAt: serverTimestamp(),
        },
        { merge: true },
      ).catch((e) => {
        if (e?.code !== 'permission-denied') throw e;
        return updateDoc(ref, mine);
      });
      await sendEmailVerification(cred.user);
      // No navigation here: the auth gate moves to /verify once the account exists.
    } catch (e) {
      setErr(authErrorMessage(e, 'Couldn’t create your account. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScreen
      title="Create account"
      subtitle="An admin approves every new member."
      footer={
        <AppButton variant="text" onPress={() => router.replace('/login')} tone="onDark">
          Already a member? Log in
        </AppButton>
      }
    >
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Field
          label="First name"
          required
          value={firstName}
          onChangeText={setFirst}
          autoComplete="given-name"
          textContentType="givenName"
          style={{ flex: 1 }}
        />
        <Field
          label="Last name"
          required
          value={lastName}
          onChangeText={setLast}
          autoComplete="family-name"
          textContentType="familyName"
          style={{ flex: 1 }}
        />
      </View>
      <Field
        label="Email"
        required
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
      />
      <View>
        <Field
          label="Password"
          required
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          autoComplete="new-password"
          textContentType="newPassword"
          right={
            <TextInput.Icon
              icon={showPassword ? 'eye-off' : 'eye'}
              onPress={() => setShowPassword((s) => !s)}
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            />
          }
        />
        <HelperText type="info">At least 6 characters.</HelperText>
      </View>
      <TermsChecks adult={adult} agreed={agreed} onAdult={setAdult} onAgreed={setAgreed} />
      {err ? <HelperText type="error">{err}</HelperText> : null}
      <AppButton onPress={submit} loading={busy} disabled={busy || !ready}>
        Sign up
      </AppButton>
    </AuthScreen>
  );
}
