import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLeaderboard } from '@/src/benchmark/hooks';
import { CardBox, CardRow, SectionHeader, cardStyles } from '@/src/components/Cards';
import { ExplainProvider, InfoLink, useExplain } from '@/src/benchmark/components/Explain';
import { shortDate } from '@/src/benchmark/components/Charts';
import { B, TAP } from '@/src/benchmark/theme';
import { mostImproved, topScore, withMe, type LeaderboardEntry, type Ranked } from '@/src/lib/leaderboard';

type Board = 'improved' | 'score';

const HOW = {
  title: 'How the leaderboard works',
  text:
    'Most improved: the levels you went up since your last benchmark, added up across the tests you did both times. ' +
    'A test you skipped or did for the first time doesn’t count, so a half-done benchmark never pulls you down. ' +
    'Top score: your latest score out of 42. ' +
    'The board shows everyone who benchmarked in the last 45 days, coaches too. ' +
    'Only your first name, last initial and these numbers are shown, never your results. ' +
    'Rather not be on it? Turn it off in Settings.',
};

/**
 * The friendly leaderboard. Ranks come from each member's own summary (see
 * src/lib/leaderboard.ts); rows aren't tappable, because members can't see
 * each other's benchmarks.
 */
export default function LeaderboardTab() {
  return (
    <ExplainProvider>
      <Leaderboard />
    </ExplainProvider>
  );
}

function Leaderboard() {
  const { firebaseUser } = useAuth();
  const explain = useExplain();
  const { loading, entries } = useLeaderboard();
  const [board, setBoard] = useState<Board>('improved');
  const uid = firebaseUser?.uid;

  const improved = useMemo(() => mostImproved(entries), [entries]);
  const scores = useMemo(() => topScore(entries), [entries]);
  const ranked = board === 'improved' ? improved.ranked : scores;
  const { rows, me } = withMe(ranked, uid);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: B.background }} contentContainerStyle={cardStyles.content}>
      <View style={styles.switchRow} accessibilityRole="radiogroup">
        {(
          [
            ['improved', 'Most improved'],
            ['score', 'Top score'],
          ] as const
        ).map(([key, label], i) => {
          const on = board === key;
          return (
            <Pressable
              key={key}
              onPress={() => setBoard(key)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              style={[styles.option, i > 0 && styles.divider, on && styles.optionOn]}
            >
              <Text style={[styles.optionText, on && styles.optionTextOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.captionRow}>
        <Text style={styles.caption}>
          {board === 'improved' ? 'Levels gained since each member’s last benchmark' : 'Latest benchmark score'}
        </Text>
        <InfoLink label="How it works" onPress={() => explain(HOW)} />
      </View>

      {rows.length === 0 ? (
        <Text style={styles.empty}>
          {board === 'improved'
            ? 'Nobody has gone up a level yet. Your next benchmark could put you first.'
            : 'No benchmarks in the last 45 days yet.'}
        </Text>
      ) : (
        <CardBox>
          {rows.map((r, i) => (
            <Row key={r.entry.uid} r={r} board={board} first={i === 0} mine={r.entry.uid === uid} />
          ))}
        </CardBox>
      )}

      {me ? (
        <>
          <SectionHeader title="Your place" />
          <CardBox>
            <Row r={me} board={board} first mine />
          </CardBox>
        </>
      ) : null}

      {board === 'improved' && improved.keepGoing.length ? (
        <>
          <SectionHeader title="Keep going 💪" />
          <CardBox>
            {improved.keepGoing.map((e, i) => (
              <CardRow
                key={e.uid}
                first={i === 0}
                title={e.uid === uid ? `${e.name} (you)` : e.name}
                subtitle={detail(e)}
                accessibilityRole="text"
              />
            ))}
          </CardBox>
        </>
      ) : null}
    </ScrollView>
  );
}

/** "12/14 tests · Nov 29" */
function detail(e: LeaderboardEntry): string {
  return `${e.testsDone} tests · ${shortDate(e.latestDate)}`;
}

const MEDALS = ['🥇', '🥈', '🥉'];

function Row({ r, board, first, mine }: { r: Ranked; board: Board; first: boolean; mine: boolean }) {
  const { entry: e, rank } = r;
  const value = board === 'improved' ? `+${e.gained} level${e.gained === 1 ? '' : 's'}` : `${e.score}/${e.maxScore}`;
  return (
    <CardRow
      first={first}
      accessibilityRole="text"
      left={
        <Text style={styles.rank} accessibilityLabel={`Place ${rank}`}>
          {MEDALS[rank - 1] ?? rank}
        </Text>
      }
      title={mine ? `${e.name} (you)` : e.name}
      subtitle={detail(e)}
      right={<Text style={[styles.value, mine && { color: B.green }]}>{value}</Text>}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  switchRow: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: B.border,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: B.surface,
  },
  option: { flex: 1, minHeight: TAP, alignItems: 'center', justifyContent: 'center' },
  divider: { borderLeftWidth: 1, borderLeftColor: B.border },
  optionOn: { backgroundColor: B.green },
  optionText: { fontSize: 15, fontWeight: '600', color: B.text },
  optionTextOn: { color: '#FFFFFF' },
  captionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  caption: { flex: 1, color: B.muted, fontSize: 13 },
  empty: { color: B.muted, textAlign: 'center', marginTop: 24, paddingHorizontal: 16 },
  rank: { width: 32, fontSize: 20, fontWeight: '700', color: B.text, textAlign: 'center' },
  value: { fontSize: 17, fontWeight: '700', color: B.text, fontVariant: ['tabular-nums'] },
});
