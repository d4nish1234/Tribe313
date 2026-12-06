import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthGate } from '@/src/hooks/useAuthGate';
import { usePushRegistration } from '@/src/hooks/usePushRegistration';
import { HeaderMenu } from '@/src/components/HeaderMenu';
import { useAuth } from '@/src/contexts/AuthContext';
import { useOnboarded } from '@/src/hooks/useOnboarded';
import { useLeaderboardSync } from '@/src/hooks/useLeaderboardSync';
import { useAppConfig } from '@/src/hooks/useAppConfig';
import { canSee } from '@/src/lib/appConfig';

// Training is the first screen; there's no Home tab.
export const unstable_settings = { initialRouteName: 'training' };

export default function TabsLayout() {
  useAuthGate();
  usePushRegistration();
  // Everyone's summary is kept up to date now, so the board is full on release.
  useLeaderboardSync();
  const { isAdmin, firebaseUser } = useAuth();
  // First run on this phone: onboarding before the tabs. Render nothing while
  // the flag is read (a few ms) so Training doesn't flash and start its listeners.
  const onboarded = useOnboarded(firebaseUser?.uid);
  // Who sees Sunday Runs and Members is set in the `config/app` doc
  // (src/lib/appConfig.ts); Leaderboard isn't released: admins only.
  // `href: null` hides a tab without removing its screen.
  const config = useAppConfig();
  const runs = canSee(config.SUNDAY_RUNS, isAdmin);
  const members = canSee(config.MEMBERS, isAdmin);
  if (onboarded === false) return <Redirect href="/onboarding" />;
  if (onboarded === undefined) return null;
  return (
    <Tabs screenOptions={{ headerShown: true, headerRight: () => <HeaderMenu /> }}>
      <Tabs.Screen
        name="training"
        options={{
          title: 'Training',
          tabBarIcon: ({ color, size }) => <Ionicons name="barbell" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="events"
        options={{
          title: 'Sunday Runs',
          href: runs ? undefined : null,
          tabBarIcon: ({ color, size }) => <Ionicons name="walk" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="members"
        options={{
          title: 'Members',
          href: members ? undefined : null,
          tabBarIcon: ({ color, size }) => <Ionicons name="people" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="benchmark"
        options={{
          title: 'Benchmark',
          tabBarIcon: ({ color, size }) => <Ionicons name="stopwatch" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="leaderboard"
        options={{
          title: 'Leaderboard',
          // Not released yet: admins only.
          href: isAdmin ? undefined : null,
          tabBarIcon: ({ color, size }) => <Ionicons name="trophy" color={color as string} size={size} />,
        }}
      />
    </Tabs>
  );
}
