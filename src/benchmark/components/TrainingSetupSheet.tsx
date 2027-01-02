import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useAuth } from '@/src/contexts/AuthContext';
import { firstTime, hasSeen, markSeenOnce } from '@/src/lib/seenOnce';
import { useQueuedSheet } from '@/src/hooks/useQueuedSheet';
import { showGuide } from '@/src/guides/GuideHost';
import { guideId } from '@/src/guides/guides';
import { WORKOUT_DAY_COUNT, normalizeDays, pickingHint } from '@/src/lib/schedule';
import { AppButton } from '@/src/components/AppButton';
import { CardBox, CardRow, SectionHeader, cardStyles } from '@/src/components/Cards';
import { useBenchmarkProfile } from '../hooks';
import { errorMessage } from '@/src/lib/errors';
import { saveTrainingOnboarding, settleWithin } from '../data';
import { latestVersion } from '../registry';
import { buildWorkouts } from '../engine/workouts';
import { formatFtIn } from '../engine/format';
import { BottomSheet } from './BottomSheet';
import { DayPicker } from './WorkoutDays';
import { WHEEL_HEIGHT, WheelBand, WheelColumn } from './WheelPicker';
import { B } from '../theme';

const TOPIC = 'training-setup';

/**
 * Training setup: height and workout days, in a sheet over the Training tab
 * the first time someone with Benchmark (so Training) opens it, once per
 * account on this phone (src/lib/seenOnce.ts, still the old onboarding key).
 * Members without Benchmark never see it: the Training tab doesn't render it.
 *
 * Everything is optional. Done, or closing it (tapping outside, Android back),
 * saves whatever was set, so a stray tap doesn't lose the days just picked;
 * Skip for now saves nothing. Either way "How Training works" comes next.
 * Someone who set up before gets just that guide, once.
 * Height opens a wheel under its row rather than a second sheet, since a sheet
 * on top of a sheet is where iOS leaves layers that block taps.
 *
 * Later steps (equipment, choosing a coach) are in docs/backlog.md.
 */
export function TrainingSetupSheet() {
  const { firebaseUser, appUser } = useAuth();
  const uid = firebaseUser?.uid;
  const { loading, profile } = useBenchmarkProfile(uid);
  const v = latestVersion();
  const names = useMemo(() => buildWorkouts(v, null).map((w) => w.name), [v]);

  // Wanted once the flag says it hasn't been done, and the profile is in, so
  // a new phone or reinstall starts from what's already saved.
  const [want, setWant] = useState(false);
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    hasSeen(uid, TOPIC).then((seen) => {
      if (!alive) return;
      setWant(!seen);
      // Set up before (e.g. on the old full-screen onboarding): just the
      // guide, once, like the other tabs.
      if (seen) firstTime(uid, guideId('training')).then((first) => first && showGuide('training'));
    });
    return () => {
      alive = false;
    };
  }, [uid]);
  const sheet = useQueuedSheet(TOPIC, want && !loading);

  // Undefined until changed here, so it starts from what's already saved.
  const [heightEdit, setHeightIn] = useState<number | null | undefined>(undefined);
  const [daysEdit, setDays] = useState<number[] | undefined>(undefined);
  const heightIn = heightEdit !== undefined ? heightEdit : (profile?.heightIn ?? null);
  const days = daysEdit ?? normalizeDays(profile?.workoutDays);
  const [full, setFull] = useState(false);
  const [heightOpen, setHeightOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Once, so the wheel's values don't change under it on every turn.
  const heightSpec = useMemo(() => v.picker('height'), [v]);
  const heightFallback = v.pickerDefault('height');
  const cols = heightSpec.fromValue(heightIn ?? heightFallback);

  const close = () => {
    if (!uid) return;
    markSeenOnce(uid, TOPIC);
    markSeenOnce(uid, guideId('training'));
    setWant(false);
    // Straight after this one, ahead of anything else waiting.
    showGuide('training', { next: true });
  };

  const finish = async (save: boolean) => {
    if (!uid || saving) return;
    if (save) {
      setSaving(true);
      setError(null);
      try {
        const name = appUser ? `${appUser.firstName} ${appUser.lastName}`.trim() : '';
        const savedDays = normalizeDays(profile?.workoutDays);
        await settleWithin(
          saveTrainingOnboarding(uid, name, {
            heightIn: heightIn !== (profile?.heightIn ?? null) ? heightIn : null,
            // Only a full set of 3, and only if it changed.
            workoutDays: days.length === WORKOUT_DAY_COUNT && days.join() !== savedDays.join() ? days : null,
          }),
        );
      } catch (e: any) {
        setError(errorMessage(e, 'Couldn’t save. Try again, or skip for now.'));
        setSaving(false);
        return;
      }
      setSaving(false);
    }
    close();
  };

  const hint = full ? 'You’ve picked 3 days. Tap one of them to unpick it first.' : days.length ? pickingHint(days) : null;
  const partial = days.length > 0 && days.length < WORKOUT_DAY_COUNT;

  return (
    <BottomSheet
      visible={sheet.visible}
      // Tapping outside or Android back keeps what was set, like Done.
      onClose={() => finish(true)}
      onClosed={sheet.onClosed}
      title={`Welcome${appUser?.firstName ? `, ${appUser.firstName}` : ''}`}
      subtitle="Two things to set up your training. Both are optional, and you can change them later."
      footer={
        <View style={styles.footer}>
          <AppButton onPress={() => finish(true)} disabled={saving} loading={saving}>
            Done
          </AppButton>
          <AppButton variant="text" onPress={() => finish(false)} disabled={saving}>
            Skip for now
          </AppButton>
        </View>
      }
    >
      <SectionHeader title="Your height" />
      <CardBox>
        <CardRow
          first
          title="Height"
          subtitle="Sets your broad jump target"
          right={
            <Text style={heightIn != null ? styles.value : cardStyles.muted}>
              {heightIn != null ? formatFtIn(heightIn) : 'Not set'}
            </Text>
          }
          onPress={() => {
            if (saving) return;
            // Opening the wheel picks the height it shows, so the row and the wheel agree.
            if (!heightOpen && heightIn == null) setHeightIn(heightFallback);
            setHeightOpen((o) => !o);
          }}
          chevron={heightOpen ? 'up' : 'down'}
          accessibilityHint={heightOpen ? 'Hides the height wheel' : 'Shows a height wheel'}
          accessibilityState={{ expanded: heightOpen }}
        />
        {heightOpen ? (
          <View style={styles.wheels}>
            <WheelBand />
            {heightSpec.columns.map((c, i) => (
              <WheelColumn
                key={i}
                values={c.values}
                value={cols[i]}
                label={c.label}
                alt={c.alt}
                onChange={(val) => setHeightIn(heightSpec.toValue(cols.map((p, j) => (j === i ? val : p))))}
              />
            ))}
          </View>
        ) : null}
      </CardBox>

      <SectionHeader title="Your workout days" />
      <CardBox style={styles.daysCard}>
        <Text style={cardStyles.muted}>
          Pick 3 days you can commit to. Your workouts go on them in order: {names.join(', then ')}.
        </Text>
        <DayPicker
          days={days}
          names={names}
          onChange={(d) => {
            setFull(false);
            setDays(d);
          }}
          onFull={() => setFull(true)}
          disabled={saving}
        />
        {hint ? (
          <Text style={partial || full ? styles.hint : cardStyles.muted} accessibilityLiveRegion="polite">
            {hint}
            {partial ? ' Days are saved once all 3 are picked.' : ''}
          </Text>
        ) : null}
      </CardBox>

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  value: { fontSize: 16, fontWeight: '600', color: B.text },
  wheels: { flexDirection: 'row', height: WHEEL_HEIGHT, marginVertical: 8, marginHorizontal: 12, gap: 8 },
  daysCard: { paddingVertical: 12, gap: 10 },
  hint: { color: B.goldText, fontSize: 13, fontWeight: '600' },
  error: { color: B.danger, fontSize: 14, marginTop: 12 },
  footer: { gap: 4, paddingTop: 8 },
});
