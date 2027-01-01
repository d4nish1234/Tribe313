import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Snackbar, Text } from 'react-native-paper';
import { format, parseISO } from 'date-fns';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/src/contexts/AuthContext';
import { useAccess } from '@/src/hooks/useAccess';
import { useMarkSeen } from '@/src/activity/track';
import { useFirstTimeGuide } from '@/src/guides/useFirstTimeGuide';
import { cardStyles } from '@/src/components/Cards';
import { NotificationsNotice } from '@/src/components/NotificationsNotice';
import { B } from '@/src/benchmark/theme';
import { useChallengeNow } from '@/src/challenge/context';
import { logDay } from '@/src/challenge/data';
import { Dial } from '@/src/challenge/components/Dial';
import { LiftedCard, SoFar, useBodyweight } from '@/src/challenge/components/Lifted';
import { useLastChallenge, useMyEntry } from '@/src/challenge/hooks';
import { liftedCard, movedLb, repJoke, type Bodyweight } from '@/src/lib/lifted';
import { boardName } from '@/src/lib/leaderboard';
import {
  REPS_PER_TURN,
  challengeTitle,
  dayLimit,
  dayNumber,
  daysBetween,
  daysFor,
  daysLeft,
  doneToday,
  percent,
  rangeLabel,
  totalOf,
  totalsOf,
  type Challenge,
  type ChallengeEntry,
} from '@/src/lib/challenge';

/** How long after the finger lifts before the count is saved. */
const SAVE_AFTER_MS = 600;

/**
 * The Challenge tab: a pill per exercise (its per cent of the goal, ✓ once
 * today's done), then the chosen exercise's total, what's left, days left and
 * the dial for today's count. The banner opens it on a given exercise (`ex`).
 */
export default function ChallengeTab() {
  const { firebaseUser } = useAuth();
  const access = useAccess();
  const now = useChallengeNow();
  const params = useLocalSearchParams<{ ex?: string }>();
  // The banner asks for an exercise (`ex`); a pill tapped since then wins until
  // the banner asks again.
  const [tapped, setTapped] = useState<{ asked: string | undefined; ex: number } | null>(null);
  const asked = Number(params.ex);
  const ex = tapped && tapped.asked === params.ex ? tapped.ex : Number.isInteger(asked) && asked >= 0 ? asked : 0;
  const setEx = (n: number) => setTapped({ asked: params.ex, ex: n });
  useMarkSeen('challenge', access.challenge);
  // "How challenges work" the first time this tab is opened (unless the New
  // challenge sheet already said it); then only from the (i).
  useFirstTimeGuide('challenge', access.challenge);
  // Once here, not in Today: that remounts on every exercise switch.
  const bodyweight = useBodyweight();

  const uid = firebaseUser?.uid;
  if (!access.challenge) {
    return (
      <View style={styles.center}>
        <Text style={cardStyles.muted}>A coach hasn’t turned on challenges for you yet.</Text>
      </View>
    );
  }
  if (now?.challenge === null && uid) {
    return <NoChallenge today={now.today} next={now.next} uid={uid} bodyweight={bodyweight} />;
  }
  if (!now?.challenge || !now.entry || !uid) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }
  const c = now.challenge;
  const pick = Math.min(ex, c.exercises.length - 1);
  return (
    <View style={{ flex: 1, backgroundColor: B.background }}>
      <NotificationsNotice />
      <Pills challenge={c} entry={now.entry} today={now.today} selected={pick} onSelect={setEx} />
      {/* Keyed by the day and exercise, so the dial starts from that count; leaving saves what's pending. */}
      <Today
        key={`${now.today}/${pick}`}
        today={now.today}
        challenge={c}
        ex={pick}
        entry={now.entry}
        uid={uid}
        bodyweight={bodyweight}
      />
    </View>
  );
}

/** How long after a challenge ends its "you lifted" card stays on the tab. */
const LAST_CARD_DAYS = 30;

/** Between challenges: what's next, and the last one's card for a while after it ends. */
function NoChallenge({
  today,
  next,
  uid,
  bodyweight,
}: {
  today: string;
  next: Challenge | null;
  uid: string;
  bodyweight: Bodyweight | null;
}) {
  const last = useLastChallenge(today);
  const recent = last && daysBetween(last.end, today) <= LAST_CARD_DAYS ? last : null;
  const entry = useMyEntry(recent?.id, uid);
  const card =
    recent && entry && bodyweight ? liftedCard(recent.exercises, totalsOf(recent, entry), bodyweight.lb) : null;
  return (
    <ScrollView style={{ backgroundColor: B.background }} contentContainerStyle={styles.noChallenge}>
      <View style={{ alignItems: 'center' }}>
        <Text style={styles.emptyTitle}>No challenge on right now</Text>
        <Text style={[cardStyles.muted, { textAlign: 'center' }]}>
          {next
            ? `Next: ${challengeTitle(next)}, ${rangeLabel(next.start, next.end)}.`
            : 'Your coaches will set up the next one soon.'}
        </Text>
      </View>
      {card && recent && bodyweight ? (
        <LiftedCard card={card} typical={bodyweight.typical} heading={`Last challenge · ${challengeTitle(recent)}`} />
      ) : null}
    </ScrollView>
  );
}

function Pills({
  challenge: c,
  entry,
  today,
  selected,
  onSelect,
}: {
  challenge: Challenge;
  entry: ChallengeEntry;
  today: string;
  selected: number;
  onSelect: (i: number) => void;
}) {
  if (c.exercises.length < 2) return null;
  const totals = totalsOf(c, entry);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.pills}
      accessibilityRole="tablist"
      style={{ flexGrow: 0 }}
    >
      {c.exercises.map((x, i) => {
        const on = i === selected;
        const pct = percent(Math.min(1, totals[i] / x.goal));
        const done = doneToday(c, entry, i, today);
        return (
          <Pressable
            key={i}
            onPress={() => onSelect(i)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${x.name}, ${pct} per cent${done ? ', done today' : ''}`}
            style={({ pressed }) => [styles.pill, on && styles.pillOn, pressed && { opacity: 0.8 }]}
          >
            <Text style={[styles.pillText, on && styles.pillTextOn]}>
              {done ? '✓ ' : ''}
              {x.name}
            </Text>
            <Text style={[styles.pillPct, on && styles.pillPctOn]}>{pct}%</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function Today({
  today,
  challenge: c,
  ex,
  entry,
  uid,
  bodyweight,
}: {
  today: string;
  challenge: Challenge;
  ex: number;
  entry: ChallengeEntry;
  uid: string;
  bodyweight: Bodyweight | null;
}) {
  const { appUser } = useAuth();
  const insets = useSafeAreaInsets();
  const x = c.exercises[ex];
  const days = daysFor(entry, ex);
  const saved = days[today] ?? 0;
  // A count saved before can't be cut by the limit; it just can't grow past it.
  const limit = Math.max(dayLimit(c, x.targets, days, today), saved);
  const [value, setValue] = useState(saved);
  const [scroll, setScroll] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // The latest of everything for the save that runs after the finger lifts.
  const latest = useRef({ value, days, name: '' });
  const name = appUser ? boardName(appUser.firstName ?? '', appUser.lastName ?? '') : 'Member';
  useLayoutEffect(() => {
    latest.current = { value, days, name };
  });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const busy = useRef(false);

  // Another phone (or the server) changed today's count: follow it, unless the
  // member is mid-turn or a save of theirs is on its way.
  useEffect(() => {
    if (!busy.current) setValue(saved);
  }, [saved]);

  const save = useCallback(() => {
    timer.current = undefined;
    const { value: n, days: d, name } = latest.current;
    logDay(c.id, uid, name, ex, d, today, n)
      .then(() => setToast('Saved'))
      .catch(() => setToast('Couldn’t save. Check your connection and turn the dial again.'))
      .finally(() => {
        if (!timer.current) busy.current = false;
      });
  }, [c.id, uid, ex, today]);

  // Leaving (or switching exercise) before the save ran: save now.
  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
        save();
      }
    },
    [save],
  );

  const onRelease = () => {
    busy.current = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(save, SAVE_AFTER_MS);
  };

  const total = totalOf(days) - saved + value;
  const shown = Math.min(total, x.goal);
  const left = Math.max(0, x.goal - total);
  const daysToGo = daysLeft(c, today);
  const day = dayNumber(c, today);
  const target = x.targets[day - 1] ?? 0;
  const missed = Math.max(0, limit - target);
  const restTomorrow = today < c.end && (x.targets[day] ?? 0) === 0;
  const unit = x.name.toLowerCase();
  // Every exercise's total, with this one's dial as it is now.
  const totals = totalsOf(c, entry).map((t, i) => (i === ex ? total : t));
  const allDone = c.exercises.every((e, i) => totals[i] >= e.goal);
  const card = allDone && bodyweight ? liftedCard(c.exercises, totals, bodyweight.lb) : null;

  let todayLine: string;
  if (target > 0 && missed > 0) todayLine = `Today’s ${target} + ${missed} you missed = ${limit}`;
  else if (target > 0) todayLine = `Today’s number: ${target}`;
  else if (limit > 0) todayLine = `Rest day. You can catch up the ${limit} you missed.`;
  else todayLine = 'Rest day. You’re all caught up.';

  let hint: string;
  if (total >= x.goal) hint = `That’s all the ${unit} done. ${repJoke(x, x.goal)}`;
  else if (limit === 0) hint = 'Nothing to log today. Enjoy the rest.';
  else if (value >= limit) hint = restTomorrow ? `That’s ${unit} done for today. Rest tomorrow.` : `That’s ${unit} done for today.`;
  else hint = `Turn clockwise to add, back to take away. Each click is 1, one turn is ${REPS_PER_TURN}.`;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={cardStyles.content} scrollEnabled={scroll}>
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <Text style={styles.kicker} numberOfLines={1}>
              {challengeTitle(c)}
            </Text>
            <Text style={styles.heroDays}>
              {daysToGo} {daysToGo === 1 ? 'day' : 'days'} left
            </Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.total}>{shown.toLocaleString('en-CA')}</Text>
            <Text style={styles.of}>
              of {x.goal.toLocaleString('en-CA')} {unit}
            </Text>
          </View>
          <View style={styles.bar}>
            <View style={[styles.fill, { width: `${Math.round((shown / x.goal) * 100)}%` }]} />
          </View>
          <Text style={styles.heroLeft}>{left.toLocaleString('en-CA')} left</Text>
          {allDone || !bodyweight ? null : (
            <SoFar lb={movedLb(c.exercises, totals.map((t, i) => Math.min(t, c.exercises[i].goal)), bodyweight.lb)} />
          )}
        </View>

        {card && bodyweight ? <LiftedCard card={card} typical={bodyweight.typical} /> : null}

        <View style={styles.todayCard}>
          <Text style={styles.section} accessibilityRole="header">
            Today · {format(parseISO(today), 'EEE d MMM')}
          </Text>
          <Text style={styles.todayLine}>{todayLine}</Text>
          <Dial
            value={value}
            limit={limit}
            label={`${x.name} today`}
            onChange={(n) => {
              busy.current = true;
              setValue(n);
            }}
            onRelease={onRelease}
            onDragging={(on) => {
              setScroll(!on);
              // A touch that changed nothing doesn't save, so don't keep ignoring updates.
              busy.current = on || !!timer.current;
            }}
          />
          <Text style={styles.hint} accessibilityLiveRegion="polite">
            {hint}
          </Text>
        </View>
      </ScrollView>
      <Snackbar
        visible={!!toast}
        onDismiss={() => setToast(null)}
        duration={1500}
        style={{ marginBottom: Math.max(insets.bottom, 12) }}
      >
        {toast}
      </Snackbar>
    </View>
  );
}

const GOLD_ON_GREEN = '#D8C38A';

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: B.background },
  hero: { backgroundColor: B.green, borderRadius: 16, padding: 18 },
  kicker: { flexShrink: 1, color: GOLD_ON_GREEN, fontSize: 13, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  totalRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 6 },
  total: { color: '#FFFFFF', fontSize: 40, lineHeight: 46, fontWeight: '700', fontVariant: ['tabular-nums'] },
  of: { color: GOLD_ON_GREEN, fontSize: 17 },
  bar: { height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.18)', marginTop: 10, marginBottom: 8, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5, backgroundColor: GOLD_ON_GREEN },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  heroDays: { color: B.greenSoft, fontSize: 13 },
  heroLeft: { color: B.greenSoft, fontSize: 13 },
  noChallenge: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 24 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: B.text, marginBottom: 6 },
  pills: { gap: 8, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 2 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: B.border,
    backgroundColor: B.surface,
  },
  pillOn: { backgroundColor: B.green, borderColor: B.green },
  pillText: { fontSize: 14, fontWeight: '600', color: B.text },
  pillTextOn: { color: '#FFFFFF' },
  pillPct: { fontSize: 14, color: B.muted, fontVariant: ['tabular-nums'] },
  pillPctOn: { color: GOLD_ON_GREEN },
  todayCard: { backgroundColor: B.surface, borderRadius: 16, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 16, gap: 10, alignItems: 'center' },
  section: { fontSize: 13, fontWeight: '700', color: B.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  todayLine: { fontSize: 15, color: B.text, textAlign: 'center' },
  hint: { fontSize: 13, lineHeight: 18, color: B.muted, textAlign: 'center', minHeight: 36 },
});
