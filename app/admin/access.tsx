import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, HelperText, Searchbar, Switch, Text } from 'react-native-paper';
import { Redirect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/src/contexts/AuthContext';
import { useMembers } from '@/src/hooks/useMembers';
import { CardBox, cardStyles } from '@/src/components/Cards';
import { B, TAP } from '@/src/benchmark/theme';
import { isDemoAccount } from '@/src/lib/members';
import { matchesWords } from '@/src/lib/search';
import { accessOf, type AccessKey } from '@/src/lib/access';
import { setAccess } from '@/src/firebase/access';

type Filter = 'all' | 'benchmark' | 'challenge';
const FILTERS: [Filter, string][] = [
  ['all', 'Everyone'],
  ['benchmark', 'No benchmark'],
  ['challenge', 'No challenge'],
];

/**
 * Admin › Member access: every approved member with a Benchmark and a
 * Challenge switch, for setting up many at once (Members › ⋮ › Access does one
 * person). Coaches always have everything, so they aren't listed. Rows have
 * their own switches, so they aren't tappable.
 */
export default function MemberAccessScreen() {
  const { isAdmin } = useAuth();
  const insets = useSafeAreaInsets();
  const { loading, members } = useMembers();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [error, setError] = useState<string | null>(null);

  const people = useMemo(
    () =>
      members
        .filter((m) => !m.isAdmin && !isDemoAccount(m))
        .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`)),
    [members],
  );
  const shown = people.filter((m) => {
    const a = accessOf(m);
    if (filter === 'benchmark' && a.benchmark) return false;
    if (filter === 'challenge' && a.challenge) return false;
    return matchesWords(`${m.firstName} ${m.lastName}`, query);
  });

  if (!isAdmin) return <Redirect href="/" />;
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  const change = (uid: string, key: AccessKey, on: boolean) => {
    setError(null);
    setAccess(uid, key, on).catch(() => setError('Couldn’t save. Check your connection and try again.'));
  };

  return (
    <ScrollView
      style={{ backgroundColor: B.background }}
      contentContainerStyle={[cardStyles.content, { paddingBottom: 24 + insets.bottom }]}
      keyboardShouldPersistTaps="handled"
    >
      <Searchbar placeholder="Search members" value={query} onChangeText={setQuery} />
      <View style={styles.chips} accessibilityRole="radiogroup">
        {FILTERS.map(([key, label]) => {
          const on = filter === key;
          return (
            <Pressable
              key={key}
              onPress={() => setFilter(key)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              style={[styles.chip, on && styles.chipOn]}
            >
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <HelperText type="error">{error}</HelperText> : null}

      <CardBox>
        <View style={styles.head}>
          <Text style={[styles.headText, { flex: 1 }]}>
            {shown.length} member{shown.length === 1 ? '' : 's'}
          </Text>
          <Text style={[styles.headText, styles.col]}>Benchmark</Text>
          <Text style={[styles.headText, styles.col]}>Challenge</Text>
        </View>
        {shown.map((m) => {
          const a = accessOf(m);
          const name = `${m.firstName} ${m.lastName}`;
          return (
            <View key={m.uid} style={styles.row}>
              <Text style={styles.name} numberOfLines={2}>
                {name}
              </Text>
              <View style={styles.col}>
                <Switch
                  value={a.benchmark}
                  onValueChange={(on) => change(m.uid, 'benchmark', on)}
                  accessibilityLabel={`Benchmark for ${name}`}
                />
              </View>
              <View style={styles.col}>
                <Switch
                  value={a.challenge}
                  onValueChange={(on) => change(m.uid, 'challenge', on)}
                  accessibilityLabel={`Challenge for ${name}`}
                />
              </View>
            </View>
          );
        })}
      </CardBox>
      {shown.length === 0 ? <Text style={[cardStyles.muted, { textAlign: 'center' }]}>Nobody here.</Text> : null}
      <Text style={cardStyles.muted}>
        Benchmark: Training and Benchmark tabs. Challenge: the Challenge tab, banner and board. Turning one off hides it;
        nothing is deleted. Coaches always have everything.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: B.border,
    backgroundColor: B.surface,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: B.green, borderColor: B.green },
  chipText: { fontSize: 13, fontWeight: '600', color: B.text },
  chipTextOn: { color: '#FFFFFF' },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10 },
  headText: { fontSize: 12, fontWeight: '700', color: B.muted, textTransform: 'uppercase', letterSpacing: 0.4 },
  col: { width: 88, alignItems: 'center', textAlign: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TAP + 12,
    paddingHorizontal: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: B.divider,
  },
  name: { flex: 1, fontSize: 15, fontWeight: '600', color: B.text },
});
