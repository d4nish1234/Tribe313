import { ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { Stack, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBenchmarkSessions } from '@/src/benchmark/hooks';
import { BenchmarkRow } from '@/src/benchmark/components/ProgressView';
import { CardBox, cardStyles } from '@/src/components/Cards';
import { B } from '@/src/benchmark/theme';

/**
 * Past benchmarks, newest first, with each one's score and the change since
 * the one before. Opened from the "Past benchmarks" link on the Benchmark tab.
 */
export default function HistoryScreen() {
  const { firebaseUser } = useAuth();
  const insets = useSafeAreaInsets();
  const { loading, sessions } = useBenchmarkSessions(firebaseUser?.uid);

  return (
    <>
      <Stack.Screen options={{ title: 'Past benchmarks' }} />
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator />
        </View>
      ) : (
        <ScrollView
          style={{ backgroundColor: B.background }}
          contentContainerStyle={[cardStyles.content, { paddingBottom: 24 + insets.bottom }]}
        >
          {sessions.length === 0 ? (
            <Text style={styles.empty}>No benchmarks yet.</Text>
          ) : (
            <CardBox>
              {sessions.map((s, i) => (
                <BenchmarkRow
                  key={s.date}
                  s={s}
                  first={i === 0}
                  previous={sessions[i + 1]}
                  onPress={() => router.push({ pathname: '/benchmark/entry/[date]', params: { date: s.date } })}
                />
              ))}
            </CardBox>
          )}
        </ScrollView>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { color: B.muted, textAlign: 'center', marginTop: 24 },
});
