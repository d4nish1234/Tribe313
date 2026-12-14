import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLeaderboard } from '@/src/benchmark/hooks';
import { CardBox, CardRow, SectionHeader, cardStyles } from '@/src/components/Cards';
import { ExplainProvider, InfoLink, useExplain } from '@/src/benchmark/components/Explain';
import { shortDate } from '@/src/benchmark/components/Charts';
import { B, TAP } from '@/src/benchmark/theme';
import { refreshMyRow, refreshWholeBoard } from '@/src/benchmark/boardRefresh';
import { isDemoAccount, rowsForReal } from '@/src/lib/members';
import { useRealMembers } from '@/src/hooks/useMembers';
import { boardName, mostImproved, topScore, withMe, type LeaderboardEntry, type Ranked } from '@/src/lib/leaderboard';
import { useChallengeNow } from '@/src/challenge/context';
import { ChallengeBoard } from '@/src/challenge/components/ChallengeBoard';
import { challengeTitle, rangeLabel } from '@/src/lib/challenge';

type Board = 'improved' | 'score' | 'challenge';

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

/** What members see: the Challenge board, or when the next one starts. */
function MemberBoard() {
  const now = useChallengeNow();
  if (now?.challenge === undefined) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }
  const c = now.challenge;
  return (
    <ScrollView style={{ backgroundColor: B.background }} contentContainerStyle={cardStyles.content}>
      {c ? (
        <ChallengeBoard challenge={c} today={now.today} rotate />
      ) : (
        <View style={{ paddingVertical: 32, gap: 6 }}>
          <Text style={[styles.caption, { textAlign: 'center', fontWeight: '700' }]}>No challenge on right now</Text>
          <Text style={[cardStyles.muted, { textAlign: 'center' }]}>
            {now.next
              ? `Next: ${challengeTitle(now.next)}, ${rangeLabel(now.next.start, now.next.end)}. The board starts then.`
              : 'The board comes back with the next challenge.'}
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

function Leaderboard() {
  const { firebaseUser, appUser, isApproved } = useAuth();
  const explain = useExplain();
  const saved = useLeaderboard();
  const people = useRealMembers();
  const loading = saved.loading || people.loading;
  // Only real, approved members, even if a stray row for a demo or removed account is still saved.
  const entries = useMemo(() => rowsForReal(saved.entries, people.members), [saved.entries, people.members]);
  const [chosen, setBoard] = useState<Board>('improved');
  // "Challenge" is there while a challenge is on.
  const now = useChallengeNow();
  const challenge = now?.challenge ?? null;
  const board: Board = chosen === 'challenge' && !challenge ? 'improved' : chosen;
  const [refreshing, setRefreshing] = useState(false);
  const uid = firebaseUser?.uid;
  const isAdmin = !!appUser?.isAdmin;
  const onBoard = isApproved && !!appUser && !isDemoAccount(appUser);
  const name = appUser ? boardName(appUser.firstName ?? '', appUser.lastName ?? '') : '';

  /**
   * Works the rows out again from the saved benchmarks: a coach's refresh
   * fixes everyone's (filling in members whose app never wrote one), a
   * member's fixes their own. The board updates itself from the live listener.
   */
  const refresh = useCallback(async () => {
    if (isAdmin) await refreshWholeBoard();
    else if (uid && onBoard) await refreshMyRow(uid, name);
  }, [isAdmin, uid, onBoard, name]);

  const pull = async () => {
    setRefreshing(true);
    try {
      await refresh();
    } catch {
      // Offline or refused: the board keeps what it has.
    } finally {
      setRefreshing(false);
    }
  };

  // Coaches: once when the tab opens, so the board is complete without a pull.
  useEffect(() => {
    if (isAdmin) refreshWholeBoard().catch(() => {});
  }, [isAdmin]);

  const improved = useMemo(() => mostImproved(entries), [entries]);
  const scores = useMemo(() => topScore(entries), [entries]);
  const ranked = board === 'improved' ? improved.ranked : board === 'score' ? scores : [];
  const { rows, me } = withMe(ranked, uid);

  // Members only get the Challenge board for now; Most improved and Top score stay coaches-only.
  if (!isAdmin) return <MemberBoard />;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: B.background }}
      contentContainerStyle={cardStyles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void pull()} tintColor={B.green} />}
    >
      <View style={styles.switchRow} accessibilityRole="radiogroup">
        {(
          [
            ['improved', 'Most improved'],
            ['score', 'Top score'],
            ...(challenge ? ([['challenge', 'Challenge']] as const) : []),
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
      {board === 'challenge' && challenge && now ? (
        <>
          <Text style={styles.caption}>Who’s keeping up with {challengeTitle(challenge)}</Text>
          <ChallengeBoard challenge={challenge} today={now.today} rotate />
        </>
      ) : (
        <>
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
        </>
      )}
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
