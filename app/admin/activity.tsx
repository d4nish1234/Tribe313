import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { Redirect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { format, parseISO } from 'date-fns';
import { palette } from '@/src/theme';
import { useAuth } from '@/src/contexts/AuthContext';
import { useRealMembers } from '@/src/hooks/useMembers';
import { useToday } from '@/src/challenge/hooks';
import { loadActivity } from '@/src/activity/store';
import { CardBox, CardRow, SectionHeader, cardStyles } from '@/src/components/Cards';
import { addDays } from '@/src/lib/recurrence';
import {
  ACTIVITY_DAYS,
  FEATURES,
  FEATURE_LABELS,
  lastSeenLabel,
  summarize,
  windowStart,
  type ActivityDay,
} from '@/src/lib/activity';

const short = (date: string) => format(parseISO(date), 'MMM d');

/**
 * Admin › Activity: who has used what in the last 4 weeks, from the
 * activity docs (src/lib/activity.ts, read by src/activity/store.ts). Read once when opened, and
 * again on pull to refresh: one read per day shown, so it stays cheap.
 * Approved members only (coaches included), never demo accounts.
 */
export default function ActivityScreen() {
  const { isAdmin } = useAuth();
  const insets = useSafeAreaInsets();
  const today = useToday();
  const { loading: membersLoading, members } = useRealMembers();
  const [days, setDays] = useState<{ today: string; list: ActivityDay[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await loadActivity(windowStart(today, ACTIVITY_DAYS), today);
      setDays({ today, list });
      setError(null);
    } catch {
      setError('Couldn’t load activity. Pull down to try again.');
    }
  }, [today]);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  const people = useMemo(
    () => [...members].sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`)),
    [members],
  );
  const summary = useMemo(
    () => (days ? summarize(days.list, people.map((m) => m.uid), days.today) : null),
    [days, people],
  );

  if (!isAdmin) return <Redirect href="/" />;
  if (membersLoading || (!summary && !error)) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };
  const total = people.length;
  const of = (n: number) => `${n} of ${total}`;
  const asOf = days?.today ?? today;
  const first = days?.list.map((d) => d.date).sort()[0];
  const names = new Map(people.map((m) => [m.uid, `${m.firstName} ${m.lastName}`.trim()]));

  return (
    <ScrollView
      contentContainerStyle={[cardStyles.content, { paddingBottom: 40 + insets.bottom }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {summary ? (
        <>
          {!first ? (
            <Text style={cardStyles.muted}>
              Nothing recorded yet. It starts as members open the app after this update.
            </Text>
          ) : first > windowStart(asOf, ACTIVITY_DAYS) ? (
            <Text style={cardStyles.muted}>
              Counting since {short(first)}, so earlier weeks look quiet.
            </Text>
          ) : null}

          <SectionHeader title="Active members" />
          <CardBox>
            <CardRow first title="Today" right={<Text style={styles.num}>{of(summary.activeToday)}</Text>} />
            <CardRow title="Last 7 days" right={<Text style={styles.num}>{of(summary.active7)}</Text>} />
            <CardRow
              title={`Last ${ACTIVITY_DAYS} days`}
              right={<Text style={styles.num}>{of(summary.active28)}</Text>}
            />
          </CardBox>

          <SectionHeader title="Each week" />
          <CardBox>
            {summary.weeks
              .map((n, i) => {
                const start = addDays(windowStart(asOf, ACTIVITY_DAYS), i * 7);
                return { n, label: `${short(start)} – ${short(addDays(start, 6))}` };
              })
              .reverse()
              .map((w, i) => (
                <CardRow
                  key={w.label}
                  first={i === 0}
                  title={w.label}
                  right={<Text style={styles.num}>{of(w.n)}</Text>}
                />
              ))}
          </CardBox>

          <SectionHeader title="Last 7 days, by feature" />
          <CardBox>
            {FEATURES.map((f, i) => {
              const s = summary.features[f];
              return (
                <CardRow
                  key={f}
                  first={i === 0}
                  title={FEATURE_LABELS[f].title}
                  subtitle={`${FEATURE_LABELS[f].detail} · ${s.visits7} ${s.visits7 === 1 ? 'day' : 'days'} in all`}
                  right={<Text style={styles.num}>{s.people7 === 1 ? '1 person' : `${s.people7} people`}</Text>}
                />
              );
            })}
          </CardBox>

          <SectionHeader title="Members, longest away first" />
          <CardBox>
            {summary.members.map((m, i) => (
              <CardRow
                key={m.uid}
                first={i === 0}
                title={names.get(m.uid) || 'Member'}
                subtitle={
                  m.lastSeen
                    ? `${lastSeenLabel(m.lastSeen, asOf)} · ${m.days} ${m.days === 1 ? 'day' : 'days'} · ${m.features
                        .map((f) => FEATURE_LABELS[f].title)
                        .join(', ')}`
                    : lastSeenLabel(null, asOf)
                }
              />
            ))}
          </CardBox>
          <Text style={cardStyles.muted}>
            A day counts once per member, whatever they did. Opening the app without using one of these doesn’t
            count.
          </Text>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  num: { fontSize: 15, fontWeight: '600' },
  error: { color: palette.danger },
});
