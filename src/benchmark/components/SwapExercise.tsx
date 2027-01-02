import { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/contexts/AuthContext';
import { AppButton } from '@/src/components/AppButton';
import { pickOne, type PickFilter } from '@/src/lib/picker';
import { exerciseLibrary, type Exercise } from '../exercises';
import { REGION_FILTERS, exercisePickItems, exerciseSubtitle } from '../exercisePicker';
import { MAX_SWAPS, clearSwap, otherTestsUsing, setSwap, type PlanLine, type Swaps } from '../engine/swaps';
import { errorMessage } from '@/src/lib/errors';
import { saveSwaps, settleWithin } from '../data';
import { B } from '../theme';
import type { BenchmarkVersion } from '../types';
import { BottomSheet } from './BottomSheet';

const FILTERS: PickFilter[] = [
  { id: 'similar', label: 'Similar', hint: 'Works the same main muscles. Closest match first.' },
  ...REGION_FILTERS,
];

interface Ask {
  testKey: string;
  from: Exercise;
  to: Exercise;
  others: string[];
}

/**
 * Swapping exercises in the member's workouts: `swap` opens the picker for a
 * line, and asks "Swap it everywhere?" when other tests' plans use the same
 * exercise; `undo` removes the swap a line shows. Render `sheet` once.
 * `swaps` is the member's saved swaps (cleaned).
 */
export function useSwapExercise(v: BenchmarkVersion, swaps: Swaps) {
  const { firebaseUser, appUser } = useAuth();
  const [ask, setAsk] = useState<Ask | null>(null);
  // The picker is awaited; read the newest swaps when it returns.
  const latest = useRef(swaps);
  useEffect(() => {
    latest.current = swaps;
  }, [swaps]);
  const lib = exerciseLibrary();

  const save = async (next: Swaps) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    if (Object.keys(next).length > MAX_SWAPS) {
      Alert.alert('Too many swaps', 'Undo a few swaps first, then try again.');
      return;
    }
    const name = appUser ? `${appUser.firstName} ${appUser.lastName}`.trim() : '';
    try {
      await settleWithin(saveSwaps(uid, name, next));
    } catch (e: any) {
      Alert.alert('Couldn’t save', errorMessage(e, 'Check your internet and try again.'));
    }
  };

  const swap = async (testKey: string, line: PlanLine) => {
    const from = line.baseId ? lib.get(line.baseId) : null;
    if (!from) return;
    const items = exercisePickItems(lib.similar(from.id)).map((it) =>
      it.id === from.id ? { ...it, subtitle: `In your plan · ${exerciseSubtitle(from)}` } : it,
    );
    const picked = await pickOne({
      title: 'Swap exercise',
      note: `Replacing: ${line.planText}`,
      items,
      selected: line.exerciseId ? [line.exerciseId] : [],
      filters: FILTERS,
      searchPlaceholder: 'Search exercises',
    });
    if (!picked || picked === line.exerciseId) return;
    const swaps = latest.current;
    if (picked === from.id) {
      await save(clearSwap(swaps, testKey, from.id));
      return;
    }
    const to = lib.get(picked);
    if (!to) return;
    const others = otherTestsUsing(lib, v, testKey, from.id);
    // Nowhere else to ask about: swapping it everywhere is the same as here.
    if (!others.length) await save(setSwap(swaps, 'all', testKey, from.id, to.id));
    else setAsk({ testKey, from, to, others });
  };

  const undo = (testKey: string, line: PlanLine) => {
    if (line.baseId) void save(clearSwap(latest.current, testKey, line.baseId));
  };

  const answer = (scope: 'all' | 'test') => {
    if (!ask) return;
    setAsk(null);
    void save(setSwap(latest.current, scope, ask.testKey, ask.from.id, ask.to.id));
  };

  const testName = (k: string) => v.tests[k]?.name.toLowerCase() ?? k;
  const sheet = (
    <BottomSheet
      visible={!!ask}
      onClose={() => setAsk(null)}
      title="Swap it everywhere?"
      footer={
        <View style={{ gap: 8, marginTop: 8 }}>
          <AppButton onPress={() => answer('all')}>Swap everywhere</AppButton>
          <AppButton variant="secondary" onPress={() => answer('test')}>
            {ask ? `Just for ${testName(ask.testKey)}` : 'Just here'}
          </AppButton>
        </View>
      }
    >
      {ask ? (
        <View style={{ gap: 12 }}>
          <View
            style={styles.change}
            accessible
            accessibilityLabel={`${ask.to.name} instead of ${ask.from.name}`}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.old}>{ask.from.name}</Text>
              <Text style={styles.new}>{ask.to.name}</Text>
            </View>
            <Ionicons name="swap-horizontal" size={22} color={B.goldText} />
          </View>
          <Text style={styles.body}>
            {ask.from.name} is also in your training for {listJoin(ask.others.map(testName))}. Swap it there too?
          </Text>
        </View>
      ) : null}
    </BottomSheet>
  );

  return { swap, undo, sheet };
}

function listJoin(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

const styles = StyleSheet.create({
  change: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: B.background,
    borderRadius: 12,
    padding: 12,
  },
  old: { fontSize: 14, color: B.muted, textDecorationLine: 'line-through' },
  new: { fontSize: 16, fontWeight: '600', color: B.text },
  body: { fontSize: 16, lineHeight: 23, color: B.text },
});
