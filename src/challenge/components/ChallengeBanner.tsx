import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native';
import { Text } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { B } from '@/src/benchmark/theme';
import { dateIn } from '@/src/lib/recurrence';
import { bannerMode, challengeTitle, daysLeft, firstToDo, totalsOf } from '@/src/lib/challenge';
import { useChallengeNow } from '../context';

const open = (ex: number) => router.navigate({ pathname: '/challenge', params: { ex: String(ex) } });

/**
 * Today's challenge under the header of every tab but Challenge itself: its
 * name and days left, then one exercise at a time (total / goal and a bar),
 * with dots for the others and a sideways swipe between them. It opens on the
 * first exercise not done today. On the day the member finishes everything
 * it says so; after that it shrinks to a small pill. No challenge: nothing.
 *
 * VoiceOver gets one button that reads every exercise, so nobody has to swipe
 * through pages.
 */
export function ChallengeBanner() {
  const now = useChallengeNow();
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const c = now?.challenge;
  const entry = now?.entry;
  const today = now?.today ?? '';
  const start = c && entry ? firstToDo(c, entry, today) : 0;
  // Open on what's left today: once per challenge and day, and when the width is known.
  const openedOn = useRef('');
  useEffect(() => {
    if (!c || !entry || !width) return;
    const key = `${c.id}/${today}/${width}`;
    if (openedOn.current === key) return;
    openedOn.current = key;
    setPage(start);
    requestAnimationFrame(() => scroller.current?.scrollTo({ x: start * width, animated: false }));
  }, [c, entry, today, width, start]);

  if (!c || !entry) return null;
  const totals = totalsOf(c, entry);
  const allDone = c.exercises.every((x, i) => totals[i] >= x.goal);
  const finishedOn = allDone && entry.reachedAt ? dateIn(entry.reachedAt) : null;
  const mode = bannerMode(allDone, finishedOn, today);
  const title = challengeTitle(c);
  const left = daysLeft(c, today);
  const leftText = `${left} day${left === 1 ? '' : 's'} left`;
  const summary = c.exercises
    .map((x, i) => `${x.name} ${Math.min(totals[i], x.goal)} of ${x.goal}`)
    .join(', ');

  if (mode === 'done') {
    return (
      <View style={styles.wrap}>
        <Pressable
          onPress={() => open(0)}
          style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`${title}: done`}
          accessibilityHint="Opens the challenge."
        >
          <Text style={styles.pillText} numberOfLines={1}>
            {title} · done
          </Text>
          <Ionicons name="checkmark-circle" size={20} color={B.green} />
        </Pressable>
      </View>
    );
  }

  if (mode === 'justDone') {
    return (
      <View style={styles.wrap}>
        <Pressable
          onPress={() => open(0)}
          style={({ pressed }) => [styles.card, styles.doneRow, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`You did it: ${title}, all done`}
          accessibilityHint="Opens the challenge."
        >
          <Ionicons name="checkmark-circle-outline" size={28} color={B.gold} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>You did it 🎉</Text>
            <Text style={styles.sub}>{title}: every rep done. Well done.</Text>
          </View>
        </Pressable>
      </View>
    );
  }

  const many = c.exercises.length > 1;
  return (
    <View style={styles.wrap}>
      <View
        style={styles.card}
        accessible
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${leftText}. ${summary}.`}
        accessibilityHint="Opens the challenge."
        onAccessibilityTap={() => open(page)}
      >
        <Pressable onPress={() => open(page)} style={({ pressed }) => [styles.top, pressed && styles.pressed]}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <View style={styles.leftRow}>
            <Text style={styles.sub}>{leftText}</Text>
            <Ionicons name="chevron-forward" size={16} color={B.greenSoft} />
          </View>
        </Pressable>
        <View onLayout={(e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width))}>
          <ScrollView
            ref={scroller}
            horizontal
            pagingEnabled
            scrollEnabled={many}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => width && setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          >
            {c.exercises.map((x, i) => {
              const done = Math.min(totals[i], x.goal);
              return (
                <Pressable key={i} onPress={() => open(i)} style={({ pressed }) => [{ width }, pressed && styles.pressed]}>
                  <View style={styles.exRow}>
                    <Text style={styles.exName} numberOfLines={1}>
                      {x.name}
                    </Text>
                    <Text style={styles.count}>
                      <Text style={styles.countBig}>{done.toLocaleString('en-CA')}</Text>
                      <Text style={styles.goal}> / {x.goal.toLocaleString('en-CA')}</Text>
                    </Text>
                  </View>
                  <View style={styles.bar}>
                    <View style={[styles.fill, { width: `${Math.round((done / x.goal) * 100)}%` }]} />
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
        {many && (
          <View style={styles.dots}>
            {c.exercises.map((_, i) => (
              <View key={i} style={[styles.dot, i === page && styles.dotOn]} />
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const GOLD_ON_GREEN = '#D8C38A';

const styles = StyleSheet.create({
  wrap: { backgroundColor: B.background, paddingHorizontal: 16, paddingTop: 12 },
  card: {
    backgroundColor: B.green,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
    width: '100%',
    maxWidth: 528,
    alignSelf: 'center',
    overflow: 'hidden',
  },
  pressed: { opacity: 0.85 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, minHeight: 24 },
  leftRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  title: { flexShrink: 1, color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  exRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginTop: 6 },
  exName: { flexShrink: 1, color: '#FFFFFF', fontSize: 13 },
  count: { color: '#FFFFFF' },
  countBig: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  goal: { color: GOLD_ON_GREEN, fontSize: 13 },
  bar: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.18)', marginTop: 6, marginBottom: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4, backgroundColor: GOLD_ON_GREEN },
  sub: { color: B.greenSoft, fontSize: 12 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingTop: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.35)' },
  dotOn: { backgroundColor: GOLD_ON_GREEN },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: B.greenSoft,
    width: '100%',
    maxWidth: 528,
    alignSelf: 'center',
  },
  pillText: { flexShrink: 1, color: B.green, fontSize: 14, fontWeight: '600' },
});
