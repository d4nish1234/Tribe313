import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, View, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native';
import { Text } from 'react-native-paper';
import { useFocusEffect } from 'expo-router';
import { B } from '@/src/benchmark/theme';

const ROTATE_MS = 5000;

/**
 * "Together so far": everyone's reps for one exercise at a time, with dots.
 * With `rotate`, it moves to the next exercise every 5 seconds. A swipe stops
 * it until the member leaves the screen and comes back. It never moves with
 * Reduce Motion or VoiceOver on; VoiceOver reads every exercise at once.
 */
export function TogetherCard({
  kicker,
  items,
  rotate,
}: {
  kicker: string;
  items: { name: string; total: number }[];
  rotate: boolean;
}) {
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);
  const [focused, setFocused] = useState(false);
  const scroller = useRef<ScrollViewInstance>(null);
  const many = items.length > 1;

  useEffect(() => {
    let alive = true;
    Promise.all([AccessibilityInfo.isReduceMotionEnabled(), AccessibilityInfo.isScreenReaderEnabled()])
      .then(([motion, reader]) => alive && setStill(motion || reader))
      .catch(() => {});
    const subs = [
      AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => on && setStill(true)),
      AccessibilityInfo.addEventListener('screenReaderChanged', (on) => on && setStill(true)),
    ];
    return () => {
      alive = false;
      subs.forEach((s) => s.remove());
    };
  }, []);

  // Coming back to the screen starts it again.
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      setPaused(false);
      return () => setFocused(false);
    }, []),
  );

  useEffect(() => {
    if (!rotate || !many || paused || still || !focused || !width) return;
    const t = setTimeout(() => {
      const next = (page + 1) % items.length;
      scroller.current?.scrollTo({ x: next * width, animated: true });
      setPage(next);
    }, ROTATE_MS);
    return () => clearTimeout(t);
  }, [rotate, many, paused, still, focused, width, page, items.length]);

  const summary = items.map((x) => `${x.total.toLocaleString('en-CA')} ${x.name.toLowerCase()}`).join(', ');

  return (
    <View style={styles.card} accessible accessibilityLabel={`${kicker}: ${summary}`}>
      <Text style={styles.kicker}>{kicker}</Text>
      <View onLayout={(e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width))}>
        <ScrollView
          ref={scroller}
          horizontal
          pagingEnabled
          scrollEnabled={many}
          showsHorizontalScrollIndicator={false}
          onScrollBeginDrag={() => setPaused(true)}
          onMomentumScrollEnd={(e) => width && setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        >
          {items.map((x, i) => (
            <View key={i} style={[styles.page, { width }]}>
              <Text style={styles.value}>{x.total.toLocaleString('en-CA')}</Text>
              <Text style={styles.name} numberOfLines={1}>
                {x.name.toLowerCase()}
              </Text>
            </View>
          ))}
        </ScrollView>
      </View>
      {many && (
        <View style={styles.dots}>
          {items.map((_, i) => (
            <View key={i} style={[styles.dot, i === page && styles.dotOn]} />
          ))}
        </View>
      )}
    </View>
  );
}

const GOLD_ON_GREEN = '#D8C38A';

const styles = StyleSheet.create({
  card: { backgroundColor: B.green, borderRadius: 14, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, overflow: 'hidden' },
  kicker: { color: GOLD_ON_GREEN, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  page: { flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingTop: 4 },
  value: { color: '#FFFFFF', fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
  name: { flexShrink: 1, color: B.greenSoft, fontSize: 15 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingTop: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.35)' },
  dotOn: { backgroundColor: GOLD_ON_GREEN },
});
