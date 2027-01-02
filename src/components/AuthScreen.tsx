import type { ReactNode } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandLogo } from './BrandLogo';
import { FormScroll } from './FormScroll';
import { palette } from '../theme';

/**
 * Shared layout for the signed-out and waiting screens (log in, sign up,
 * reset, verify, waiver, pending, evicted): the 313 Tribe logo on green, with the
 * content on a white card underneath.
 */
export function AuthScreen({
  title,
  subtitle,
  children,
  footer,
  refreshing,
  onRefresh,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <FormScroll
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={palette.gold} />
          ) : undefined
        }
      >
        <View style={styles.above} />
        <BrandLogo size="large" style={styles.logo} />
        <View style={styles.card}>
          <Text variant="headlineSmall" style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          <View style={styles.body}>{children}</View>
        </View>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
        <View style={styles.below} />
      </FormScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.primary },
  scroll: { flexGrow: 1, paddingHorizontal: 20 },
  // The spare height, a sixth above and the rest below: high enough that the
  // keyboard leaves Log in showing. Both shrink to nothing on a long form.
  above: { flexGrow: 1 },
  below: { flexGrow: 5 },
  logo: { paddingVertical: 0, marginBottom: 32 },
  card: {
    backgroundColor: palette.surface,
    borderRadius: 20,
    padding: 20,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  title: { fontWeight: '700', color: palette.text },
  subtitle: { color: palette.muted, marginTop: 4 },
  body: { marginTop: 16, gap: 12 },
  footer: { marginTop: 16, alignItems: 'center', gap: 4 },
});
