import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { useAuth } from '@/src/contexts/AuthContext';
import { useRealMembers } from '@/src/hooks/useMembers';
import { useLeaderboard } from '@/src/benchmark/hooks';
import { B } from '@/src/benchmark/theme';
import { CardBox, CardRow, SectionHeader, cardStyles } from '@/src/components/Cards';
import { accessOf } from '@/src/lib/access';
import { boardName } from '@/src/lib/leaderboard';
import { dateIn } from '@/src/lib/recurrence';
import {
  challengeTitle,
  notStarted,
  rankChallenge,
  repsLines,
  togetherTotals,
  totalsOf,
  whenIs,
  type Challenge,
} from '@/src/lib/challenge';
import { useEntries } from '../hooks';
import { TogetherCard } from './TogetherCard';

const MEDALS = ['🥇', '🥈', '🥉'];

/**
 * Who's keeping up with a challenge: everyone's reps together (one exercise at
 * a time), then everyone by how much of the whole challenge they've done. The
 * same per cent shares a place; whoever got there first is listed first. "On
 * track" means the whole plan up to today on every exercise (after the end:
 * all of it). Everyone who hasn't logged a rep yet is listed under it by name,
 * without a place. Only approved members with the Challenge switch on who aren't
 * demo accounts, and nobody whose leaderboard row is `hidden`.
 *
 * `showReps` (the coach's challenge screen only): each row also lists that
 * member's reps per exercise, so a past challenge keeps a final record of who
 * did what. Members' boards show the per cent only.
 */
export function ChallengeBoard({
  challenge: c,
  today,
  rotate,
  showReps = false,
}: {
  challenge: Challenge;
  today: string;
  rotate: boolean;
  showReps?: boolean;
}) {
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;
  const { loading, entries } = useEntries(c.id);
  const members = useRealMembers();
  const board = useLeaderboard();
  const when = whenIs(c, today);

  const { shown, waiting } = useMemo(() => {
    const hidden = new Set(board.entries.filter((e) => e.hidden).map((e) => e.uid));
    const people = members.members
      .filter((m) => accessOf(m).challenge && !hidden.has(m.uid))
      .map((m) => ({
        uid: m.uid,
        name: boardName(m.firstName ?? '', m.lastName ?? ''),
        joined: m.createdAt?.toMillis ? dateIn(m.createdAt.toMillis()) : null,
      }));
    const allowed = new Set(people.map((p) => p.uid));
    return {
      shown: entries.filter((e) => allowed.has(e.uid) && totalsOf(c, e).some((n) => n > 0)),
      waiting: notStarted(c, entries, people, today),
    };
  }, [c, entries, members.members, board.entries, today]);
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
      ) : null}
      {ranked.length > 0 ? (
        <>
          <SectionHeader
            title="Of the whole challenge"
            right={
              <Text style={cardStyles.muted}>
                {keepingUp} of {ranked.length + waiting.length} {past ? 'finished' : 'on track'}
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
                  subtitle={
                    showReps ? <Text style={styles.reps}>{repsLines(c, totalsOf(c, r.entry)).join('\n')}</Text> : undefined
                  }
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
      ) : null}
      {waiting.length > 0 ? (
        <>
          <SectionHeader
            title={past ? 'Didn’t log any reps' : 'Not started yet'}
            right={<Text style={cardStyles.muted}>{waiting.length}</Text>}
          />
          <CardBox>
            {waiting.map((p, i) => (
              <CardRow
                key={p.uid}
                first={i === 0}
                accessibilityRole="text"
                title={p.uid === uid ? `${p.name} (you)` : p.name}
                right={<Text style={styles.zero}>0%</Text>}
              />
            ))}
          </CardBox>
        </>
      ) : null}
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
  reps: { color: B.muted, fontSize: 13, marginTop: 2, fontVariant: ['tabular-nums'] },
  zero: { fontSize: 17, color: B.muted, fontVariant: ['tabular-nums'], minWidth: 48, textAlign: 'right' },
  total: { fontSize: 17, fontWeight: '700', color: B.text, fontVariant: ['tabular-nums'], minWidth: 48, textAlign: 'right' },
});
