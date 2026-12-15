import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CardBox, cardStyles } from '@/src/components/Cards';
import { SUPPORT_LABEL, SUPPORT_URL, TERMS_VERSION, WAIVER } from '@/src/lib/terms';
import { palette } from '@/src/theme';

/**
 * The full Waiver and Terms. Opened from sign-up (signed out), the one-time
 * screen and Settings, so it reads nothing from the account. The auth gate
 * leaves this screen alone (useAuthGate).
 */
export default function Waiver() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView contentContainerStyle={[cardStyles.content, { paddingBottom: 24 + insets.bottom }]}>
      <CardBox style={styles.card}>
        <View style={{ gap: 4 }}>
          <Text variant="titleLarge" style={styles.title} accessibilityRole="header">
            {WAIVER.title}
          </Text>
          <Text style={cardStyles.muted}>
            Version {TERMS_VERSION} · Last updated {WAIVER.updated}
          </Text>
        </View>
        <Text style={styles.body}>{WAIVER.intro}</Text>
        {WAIVER.sections.map((s, i) => (
          <View key={s.title} style={{ gap: 4 }}>
            <Text style={styles.heading} accessibilityRole="header">
              {i + 1}. {s.title}
            </Text>
            <Text style={styles.body}>{s.body}</Text>
          </View>
        ))}
        <Text style={styles.body}>
          {WAIVER.contact}{' '}
          <Text style={styles.link} onPress={() => Linking.openURL(SUPPORT_URL)} accessibilityRole="link">
            {SUPPORT_LABEL}
          </Text>
          .
        </Text>
        <Text style={[styles.body, { fontWeight: '600' }]}>{WAIVER.closing}</Text>
      </CardBox>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: 16, paddingVertical: 16, gap: 16 },
  title: { fontWeight: '700', color: palette.text },
  heading: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: palette.text },
  body: { fontSize: 15, lineHeight: 22, color: palette.text },
  link: { color: palette.goldText, textDecorationLine: 'underline' },
});
