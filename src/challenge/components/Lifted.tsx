import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBenchmarkSessions } from '@/src/benchmark/hooks';
import { B } from '@/src/benchmark/theme';
import { bodyweightFrom, compare, type Bodyweight, type LiftedCard as Card } from '@/src/lib/lifted';

/** Fluent Emoji 3D (Microsoft, MIT: assets/lifted/LICENSE-fluent-emoji.txt), one per object in src/lib/lifted.ts. */
const IMAGES: Record<string, number> = {
  latte: require('../../../assets/lifted/latte.webp'),
  'bowling-ball': require('../../../assets/lifted/bowling-ball.webp'),
  watermelon: require('../../../assets/lifted/watermelon.webp'),
  dog: require('../../../assets/lifted/dog.webp'),
  kangaroo: require('../../../assets/lifted/kangaroo.webp'),
  gorilla: require('../../../assets/lifted/gorilla.webp'),
  bear: require('../../../assets/lifted/bear.webp'),
  horse: require('../../../assets/lifted/horse.webp'),
  moose: require('../../../assets/lifted/moose.webp'),
  cow: require('../../../assets/lifted/cow.webp'),
  car: require('../../../assets/lifted/car.webp'),
  pickup: require('../../../assets/lifted/pickup.webp'),
  elephant: require('../../../assets/lifted/elephant.webp'),
  't-rex': require('../../../assets/lifted/t-rex.webp'),
  bus: require('../../../assets/lifted/bus.webp'),
  airplane: require('../../../assets/lifted/airplane.webp'),
  whale: require('../../../assets/lifted/whale.webp'),
  'statue-of-liberty': require('../../../assets/lifted/statue-of-liberty.webp'),
  rocket: require('../../../assets/lifted/rocket.webp'),
  trophy: require('../../../assets/lifted/trophy.webp'),
};

export const liftedImage = (id: string) => IMAGES[id] ?? IMAGES.trophy;

/** The member's bodyweight for the maths: their latest benchmark's, else a typical one. Null while loading. */
export function useBodyweight(): Bodyweight | null {
  const { firebaseUser } = useAuth();
  const { loading, sessions } = useBenchmarkSessions(firebaseUser?.uid);
  // Null while loading, so the count doesn't jump from the typical weight to theirs.
  return loading ? null : bodyweightFrom(sessions);
}

/** "You did all 500 push-ups. That's about 12 pickup trucks." with its picture and joke. */
export function LiftedCard({ card, typical, heading }: { card: Card; typical: boolean; heading?: string }) {
  const lines = [heading, card.title, card.weight, card.joke].filter(Boolean).join(' ');
  return (
    <View style={styles.card} accessible accessibilityLabel={lines}>
      {heading ? <Text style={styles.heading}>{heading}</Text> : null}
      <Image source={liftedImage(card.image)} style={styles.image} contentFit="contain" accessible={false} />
      <Text style={styles.title}>{card.title}</Text>
      {card.weight ? <Text style={styles.weight}>{card.weight}</Text> : null}
      <Text style={styles.joke}>{card.joke}</Text>
      {card.weight ? (
        <Text style={styles.note}>
          {typical
            ? 'Each rep lifts part of your bodyweight. Rough maths, using a typical bodyweight.'
            : 'Each rep lifts part of your bodyweight. Rough maths, using your bodyweight from your last benchmark.'}
        </Text>
      ) : null}
    </View>
  );
}

/** "So far, you’ve lifted the weight of about 6 cows", with a small picture. Nothing until there's a latte's worth. */
export function SoFar({ lb }: { lb: number }) {
  const c = compare(lb);
  if (!c) return null;
  return (
    <View style={styles.soFar} accessible accessibilityLabel={`So far, you’ve lifted the weight of ${c.text}`}>
      <Image source={liftedImage(c.object.id)} style={styles.soFarImage} contentFit="contain" accessible={false} />
      <Text style={styles.soFarText}>So far, you’ve lifted the weight of {c.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: B.surface, borderRadius: 16, padding: 18, alignItems: 'center', gap: 6 },
  heading: { fontSize: 13, fontWeight: '700', color: B.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  image: { width: 96, height: 96, marginVertical: 4 },
  title: { fontSize: 17, fontWeight: '700', color: B.text, textAlign: 'center' },
  weight: { fontSize: 17, color: B.green, fontWeight: '600', textAlign: 'center' },
  joke: { fontSize: 15, lineHeight: 21, color: B.text, textAlign: 'center' },
  note: { fontSize: 12, color: B.muted, textAlign: 'center', marginTop: 4 },
  soFar: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  soFarImage: { width: 22, height: 22 },
  soFarText: { color: '#FFFFFF', fontSize: 14, flexShrink: 1 },
});
