import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/src/contexts/AuthContext';
import { AppButton } from '@/src/components/AppButton';
import { BottomSheet } from '@/src/benchmark/components/BottomSheet';
import { B } from '@/src/benchmark/theme';
import { challengeTitle, goalLine } from '@/src/lib/challenge';
import { useChallengeNow } from '../context';

/** Seen flags live on the phone, one per account and challenge, like onboarding's. */
const key = (uid: string, id: string) => `challenge:seen:${uid}:${id}`;
/** Closed this session, so a live update can't reopen it before the flag is stored. */
const seenNow = new Set<string>();

/**
 * "New challenge" the first time a member opens the app while a challenge
 * is on. Just an FYI: everyone is already in, so there's nothing to join.
 */
export function NewChallengeSheet() {
  const { firebaseUser } = useAuth();
  const now = useChallengeNow();
  const uid = firebaseUser?.uid;
  const c = now?.challenge;
  const id = c?.id;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!uid || !id || seenNow.has(key(uid, id))) return;
    let alive = true;
    AsyncStorage.getItem(key(uid, id))
      .then((seen) => {
        if (alive && !seen && !seenNow.has(key(uid, id))) setOpen(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [uid, id]);

  if (!uid || !c) return null;
  const close = () => {
    setOpen(false);
    seenNow.add(key(uid, c.id));
    AsyncStorage.setItem(key(uid, c.id), new Date().toISOString()).catch(() => {});
  };

  return (
    <BottomSheet
      visible={open}
      onClose={close}
      scroll={false}
      footer={
        <AppButton onPress={close} style={styles.button}>
          Let’s go
        </AppButton>
      }
    >
      <View style={styles.head}>
        <View style={styles.icon}>
          <Ionicons name="trophy-outline" size={32} color={B.goldText} />
        </View>
        <Text style={styles.kicker}>New challenge</Text>
        <Text style={styles.title} accessibilityRole="header">
          {challengeTitle(c)}
        </Text>
        <Text style={styles.goalLine}>{goalLine(c)}</Text>
        <Text style={styles.body}>It starts easy and builds up, with rest days built in. Do them however you like.</Text>
      </View>
      <View style={styles.points}>
        <Point icon="sync-outline" text="Turn the dial on the Challenge tab to log your reps." />
        <Point icon="stats-chart-outline" text="Your progress shows at the top of every tab." />
        <Point icon="calendar-outline" text="Each day has a number. Missed some? Catch up on the next days." />
      </View>
    </BottomSheet>
  );
}

function Point({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={styles.point}>
      <Ionicons name={icon} size={20} color={B.green} />
      <Text style={styles.pointText}>{text}</Text>
    </View>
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
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700', color: B.green, textAlign: 'center' },
  goalLine: { fontSize: 16, lineHeight: 22, fontWeight: '600', color: B.text, textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 21, color: B.text, textAlign: 'center' },
  points: { marginTop: 16, gap: 10, backgroundColor: B.background, borderRadius: 14, padding: 14 },
  point: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  pointText: { flex: 1, fontSize: 14, lineHeight: 20, color: B.text },
  button: { marginTop: 16 },
});
