import { StyleSheet, View } from 'react-native';
import { Checkbox } from 'react-native-paper';
import { router } from 'expo-router';
import { AppButton } from './AppButton';
import { palette } from '../theme';

/**
 * The two boxes a member ticks to agree to the waiver (src/lib/terms.ts), used
 * on sign-up and on the one-time screen. Each row is one checkbox for
 * VoiceOver; the link to the full text sits on its own line, outside the rows.
 */
export function TermsChecks({
  adult,
  agreed,
  onAdult,
  onAgreed,
  showLink = true,
}: {
  adult: boolean;
  agreed: boolean;
  onAdult: (v: boolean) => void;
  onAgreed: (v: boolean) => void;
  showLink?: boolean;
}) {
  return (
    <View style={styles.wrap}>
      <Checkbox.Item
        mode="android"
        position="leading"
        label="I’m 18 or older"
        status={adult ? 'checked' : 'unchecked'}
        onPress={() => onAdult(!adult)}
        style={styles.item}
        labelStyle={styles.label}
      />
      <Checkbox.Item
        mode="android"
        position="leading"
        label="I agree to the 313 Tribe Waiver and Terms"
        status={agreed ? 'checked' : 'unchecked'}
        onPress={() => onAgreed(!agreed)}
        style={styles.item}
        labelStyle={styles.label}
      />
      {showLink ? <WaiverLink /> : null}
    </View>
  );
}

export function WaiverLink({ label = 'Read the Waiver and Terms' }: { label?: string }) {
  return (
    <AppButton variant="text" onPress={() => router.push('/waiver')} style={styles.link}>
      {label}
    </AppButton>
  );
}

const styles = StyleSheet.create({
  wrap: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border, paddingTop: 4 },
  item: { paddingHorizontal: 0, paddingVertical: 4 },
  label: { textAlign: 'left', fontSize: 15, color: palette.text },
  link: { alignSelf: 'flex-start' },
});
