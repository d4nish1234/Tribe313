import { View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthGate } from '@/src/hooks/useAuthGate';
import { usePushRegistration } from '@/src/hooks/usePushRegistration';
import { HeaderMenu } from '@/src/components/HeaderMenu';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLeaderboardSync } from '@/src/hooks/useLeaderboardSync';
import { useAppConfig } from '@/src/hooks/useAppConfig';
import { canSee } from '@/src/lib/appConfig';
import { useAccess } from '@/src/hooks/useAccess';
import { ChallengeProvider } from '@/src/challenge/context';
import { ChallengeBanner } from '@/src/challenge/components/ChallengeBanner';
import { NewChallengeSheet } from '@/src/challenge/components/NewChallengeSheet';
import { PushTaps } from '@/src/components/PushTaps';
import { titleWithGuide } from '@/src/guides/HeaderTitleInfo';

// Training is the first screen; there's no Home tab.
export const unstable_settings = { initialRouteName: 'training' };

export default function TabsLayout() {
  useAuthGate();
  usePushRegistration();
  // Everyone's summary is kept up to date now, so the board is full on release.
  useLeaderboardSync();
  const { isAdmin } = useAuth();
  // Who sees Sunday Runs, Members and challenges is set in the `config/app` doc
  // (src/lib/appConfig.ts).
  // `href: null` hides a tab without removing its screen.
  const config = useAppConfig();
  const runs = canSee(config.SUNDAY_RUNS, isAdmin);
  const members = canSee(config.MEMBERS, isAdmin);
  // What a coach turned on for this member (coaches: everything). Training is
  // built from benchmarks, so it goes with Benchmark; with neither on,
  // Training stays as the landing screen and says a coach will set them up.
  const access = useAccess();
  const training = access.benchmark || !access.challenge;
  // Wait the few ms for the saved config too, so a member's Challenge tab
  // (CHALLENGES switch) doesn't flash in or out on launch.
  if (!config.ready) return null;
  return (
    // Today's challenge: a banner under the header of every tab but Challenge,
    // and a "New challenge" sheet the first time the app opens while it's on.
    <ChallengeProvider>
    <Tabs
      screenOptions={{ headerShown: true, headerRight: () => <HeaderMenu /> }}
      screenLayout={({ children, route }) => (
        <View style={{ flex: 1 }}>
          {route.name !== 'challenge' && <ChallengeBanner />}
          {children}
        </View>
      )}
    >
      <Tabs.Screen
        name="training"
        options={{
          title: 'Training',
          href: training ? undefined : null,
          // "Training ⓘ": the (i) opens its guide. Not for members with neither
          // switch: Training only says a coach will set them up.
          headerTitle: access.benchmark ? titleWithGuide('training') : undefined,
          tabBarIcon: ({ color, size }) => <Ionicons name="barbell" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="benchmark"
        options={{
          title: 'Benchmark',
          href: access.benchmark ? undefined : null,
          headerTitle: titleWithGuide('benchmark'),
          tabBarIcon: ({ color, size }) => <Ionicons name="stopwatch" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="challenge"
        options={{
          title: 'Challenge',
          href: access.challenge ? undefined : null,
          headerTitle: titleWithGuide('challenge'),
          tabBarIcon: ({ color, size }) => <Ionicons name="flash" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="events"
        options={{
          title: 'Sunday Runs',
          // Six tabs leave room for about nine letters; the header keeps the full name.
          tabBarLabel: 'Runs',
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
        name="leaderboard"
        options={{
          title: 'Leaderboard',
          tabBarLabel: 'Board',
          // Members get the Challenge board only (Most improved and Top score
          // stay coaches-only), so it shows with the Challenge switch on.
          href: access.challenge ? undefined : null,
          tabBarIcon: ({ color, size }) => <Ionicons name="trophy" color={color as string} size={size} />,
        }}
      />
    </Tabs>
    <NewChallengeSheet />
    <PushTaps />
    </ChallengeProvider>
  );
}
