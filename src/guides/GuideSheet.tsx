import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { AppButton } from '@/src/components/AppButton';
import { BottomSheet } from '@/src/benchmark/components/BottomSheet';
import { B } from '@/src/benchmark/theme';
import type { GuidePoint } from './guides';

/**
 * The look shared by every "how it works" sheet and the "New challenge" one:
 * a round icon, an optional kicker, the title, a line or two, then the points
 * on a soft card, and one button that closes it.
 */
export function GuideSheet({
  visible,
  onClose,
  onClosed,
  icon,
  kicker,
  title,
  subtitle,
  lead,
  points,
  button,
}: {
  visible: boolean;
  onClose: () => void;
  onClosed?: () => void;
  icon: keyof typeof Ionicons.glyphMap;
  kicker?: string;
  title: string;
  subtitle?: string;
  lead?: string;
  points: GuidePoint[];
  button: string;
}) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onClosed={onClosed}
      footer={
        <AppButton onPress={onClose} style={styles.button}>
          {button}
        </AppButton>
      }
    >
      <View style={styles.head}>
        <View style={styles.icon}>
          <Ionicons name={icon} size={32} color={B.goldText} />
        </View>
        {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        {lead ? <Text style={styles.lead}>{lead}</Text> : null}
      </View>
      <View style={styles.points}>
        {points.map((p) => (
          <View key={p.text} style={styles.point}>
            <Ionicons name={p.icon} size={20} color={B.green} />
            <Text style={styles.pointText}>{p.text}</Text>
          </View>
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: 6, paddingTop: 4 },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: B.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kicker: { marginTop: 6, fontSize: 13, fontWeight: '700', color: B.goldText, textTransform: 'uppercase', letterSpacing: 0.5 },
  title: { marginTop: 6, fontSize: 24, lineHeight: 30, fontWeight: '700', color: B.green, textAlign: 'center' },
  subtitle: { fontSize: 16, lineHeight: 22, fontWeight: '600', color: B.text, textAlign: 'center' },
  lead: { fontSize: 15, lineHeight: 21, color: B.text, textAlign: 'center' },
  points: { marginTop: 16, gap: 10, backgroundColor: B.background, borderRadius: 14, padding: 14 },
  point: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  pointText: { flex: 1, fontSize: 14, lineHeight: 20, color: B.text },
  button: { marginTop: 16 },
});
