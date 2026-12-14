import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { useAuth } from '@/src/contexts/AuthContext';
import { useMembers } from '@/src/hooks/useMembers';
import { useLeaderboard } from '@/src/benchmark/hooks';
import { B } from '@/src/benchmark/theme';
import { CardBox, CardRow, SectionHeader, cardStyles } from '@/src/components/Cards';
import { isDemoAccount } from '@/src/lib/members';
import { accessOf } from '@/src/lib/access';
import { challengeTitle, rankChallenge, togetherTotals, totalsOf, whenIs, type Challenge } from '@/src/lib/challenge';
import { useEntries } from '../hooks';
import { TogetherCard } from './TogetherCard';

const MEDALS = ['🥇', '🥈', '🥉'];

/**
 * Who's keeping up with a challenge: everyone's reps together (one exercise at
 * a time), then everyone by how much of the whole challenge they've done. The
 * same per cent shares a place; whoever got there first is listed first. "On
 * track" means the whole plan up to today on every exercise (after the end:
 * all of it). Only approved members with the Challenge switch on who aren't
 * demo accounts, and nobody who turned the leaderboard off in Settings.
 */
export function ChallengeBoard({ challenge: c, today, rotate }: { challenge: Challenge; today: string; rotate: boolean }) {
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;
  const { loading, entries } = useEntries(c.id);
  const members = useMembers();
  const board = useLeaderboard();
  const when = whenIs(c, today);

  const shown = useMemo(() => {
    const allowed = new Set(
      members.members.filter((m) => !isDemoAccount(m) && accessOf(m).challenge).map((m) => m.uid),
    );
    const hidden = new Set(board.entries.filter((e) => e.hidden).map((e) => e.uid));
    return entries.filter(
      (e) => allowed.has(e.uid) && !hidden.has(e.uid) && totalsOf(c, e).some((n) => n > 0),
    );
  }, [c, entries, members.members, board.entries]);
  const ranked = useMemo(() => rankChallenge(c, shown, today), [c, shown, today]);

  if (loading || members.loading || board.loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  const together = togetherTotals(c, shown);
  const keepingUp = ranked.filter((r) => r.onTrack).length;
  const past = when === 'past';

  return (
    <View style={{ gap: 12 }}>
      <TogetherCard
        kicker={`${challengeTitle(c)} · ${past ? 'done together' : 'together so far'}`}
        items={c.exercises.map((x, i) => ({ name: x.name, total: together[i] }))}
        rotate={rotate}
      />

      {ranked.length === 0 ? (
        <Text style={styles.empty}>{when === 'future' ? 'It hasn’t started yet.' : 'Nobody has logged any reps yet.'}</Text>
      ) : (
        <>
          <SectionHeader
            title="Of the whole challenge"
            right={
              <Text style={cardStyles.muted}>
                {keepingUp} of {ranked.length} {past ? 'finished' : 'on track'}
              </Text>
            }
          />
          <CardBox>
            {ranked.map((r, i) => {
              const mine = r.entry.uid === uid;
              return (
                <CardRow
                  key={r.entry.uid}
                  first={i === 0}
                  accessibilityRole="text"
                  left={
                    <Text style={styles.place} accessibilityLabel={`Place ${r.place}`}>
                      {MEDALS[r.place - 1] ?? r.place}
                    </Text>
                  }
                  title={mine ? `${r.entry.name} (you)` : r.entry.name}
                  right={
                    <View style={styles.right}>
                      {r.onTrack ? <Text style={styles.tag}>{past ? 'Finished' : 'On track'}</Text> : null}
                      <Text style={[styles.total, mine && { color: B.green }]}>{r.percent}%</Text>
                    </View>
                  }
                />
              );
            })}
          </CardBox>
          <Text style={cardStyles.muted}>
            How much of the whole challenge is done. Same number, same place: whoever got there first is listed first.
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { paddingVertical: 24, alignItems: 'center' },
  empty: { color: B.muted, textAlign: 'center', marginTop: 12 },
  place: { width: 32, fontSize: 20, fontWeight: '700', color: B.text, textAlign: 'center' },
  right: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tag: {
    fontSize: 12,
    fontWeight: '600',
    color: B.green,
    backgroundColor: B.greenSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: 'hidden',
  },
  total: { fontSize: 17, fontWeight: '700', color: B.text, fontVariant: ['tabular-nums'], minWidth: 48, textAlign: 'right' },
});
