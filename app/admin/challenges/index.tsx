import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { Redirect, router } from 'expo-router';
import { useAuth } from '@/src/contexts/AuthContext';
import { CardBox, CardRow, SectionHeader, cardStyles } from '@/src/components/Cards';
import { B } from '@/src/benchmark/theme';
import { useChallenges, useToday } from '@/src/challenge/hooks';
import {
  addDays,
  challengeTitle,
  dayNumber,
  lengthOf,
  rangeLabel,
  whenIs,
  type Challenge,
} from '@/src/lib/challenge';

/** "8 Dec – 4 Jan · 600 push-ups, 800 squats" */
function summary(c: Challenge): string {
  const what = c.exercises.map((x) => `${x.goal.toLocaleString('en-CA')} ${x.name.toLowerCase()}`).join(', ');
  return `${rangeLabel(c.start, c.end)} · ${what}`;
}

/**
 * Coaches: the challenge on now, the coming ones (with the gaps between
 * them), and past ones. Opened from the ☰ menu. Coming ones can be changed or
 * deleted until they start; the one on now and past ones open their board.
 */
export default function ChallengesScreen() {
  const { isAdmin } = useAuth();
  const today = useToday();
  const { loading, challenges } = useChallenges();

  if (!isAdmin) return <Redirect href="/" />;
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  const current = challenges.find((c) => whenIs(c, today) === 'current') ?? null;
  const coming = challenges.filter((c) => whenIs(c, today) === 'future');
  const past = challenges.filter((c) => whenIs(c, today) === 'past').reverse();
  const open = (id: string) => router.push({ pathname: '/admin/challenges/[id]', params: { id } });

  // Coming challenges with a "No challenge …" line for each gap before them.
  const rows: ({ kind: 'gap'; from: string; to: string } | { kind: 'challenge'; c: Challenge })[] = [];
  let free = current ? addDays(current.end, 1) : today;
  for (const c of coming) {
    if (c.start > free) rows.push({ kind: 'gap', from: free, to: addDays(c.start, -1) });
    rows.push({ kind: 'challenge', c });
    free = addDays(c.end, 1);
  }

  return (
    <ScrollView style={{ backgroundColor: B.background }} contentContainerStyle={cardStyles.content}>
      <SectionHeader title="Now" />
      <CardBox>
        {current ? (
          <CardRow
            first
            title={challengeTitle(current)}
            subtitle={`${summary(current)}\nDay ${dayNumber(current, today)} of ${lengthOf(current.start, current.end)} · locked while it runs`}
            onPress={() => open(current.id)}
          />
        ) : (
          <CardRow first title="No challenge on now" subtitle="Members see no banner." chevron={null} accessibilityRole="text" />
        )}
      </CardBox>

      <SectionHeader title="Coming up" />
      <CardBox>
        {rows.map((r, i) =>
          r.kind === 'gap' ? (
            <CardRow
              key={`gap-${r.from}`}
              first={i === 0}
              title={<Text style={cardStyles.muted}>No challenge {rangeLabel(r.from, r.to)}</Text>}
              chevron={null}
              accessibilityRole="text"
            />
          ) : (
            <CardRow key={r.c.id} first={i === 0} title={challengeTitle(r.c)} subtitle={summary(r.c)} onPress={() => open(r.c.id)} />
          ),
        )}
        <CardRow
          first={rows.length === 0}
          left={<Icon source="plus" size={22} color={B.goldText} />}
          title={<Text style={styles.add}>Set up a new challenge</Text>}
          onPress={() => open('new')}
          chevron={null}
        />
      </CardBox>
      <View style={styles.note}>
        <Icon source="information-outline" size={18} color={B.goldText} />
        <Text style={styles.noteText}>
          Challenges can’t overlap; a gap between them is fine. Tap a coming one to change or delete it. Coaches get a
          reminder 10 days before a challenge ends if nothing comes next.
        </Text>
      </View>

      {past.length ? (
        <>
          <SectionHeader title="Past" />
          <CardBox>
            {past.map((c, i) => (
              <CardRow key={c.id} first={i === 0} title={challengeTitle(c)} subtitle={`${summary(c)}\nSee the final board`} onPress={() => open(c.id)} />
            ))}
          </CardBox>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  add: { fontSize: 16, fontWeight: '600', color: B.goldText },
  note: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: B.goldSoft, borderRadius: 12, padding: 12 },
  noteText: { flex: 1, fontSize: 13, lineHeight: 18, color: B.text },
});
