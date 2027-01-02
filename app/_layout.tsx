import { Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PaperProvider } from 'react-native-paper';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';

import { AuthProvider } from '@/src/contexts/AuthContext';
import { lightTheme, navTheme } from '@/src/theme';
import { GuideHost } from '@/src/guides/GuideHost';
import { titleWithGuide } from '@/src/guides/HeaderTitleInfo';
import { HeaderClose } from '@/src/components/HeaderClose';

const queryClient = new QueryClient();

/** A screen that opens as a sheet: an X at the top right, and no back arrow next to it on Android. */
const sheetOptions = {
  headerShown: true,
  presentation: 'modal',
  headerBackVisible: false,
  headerRight: () => <HeaderClose />,
} as const;

export default function RootLayout() {
  // Screens don't set explicit backgrounds yet, so they assume a light surface.
  // Following the device's dark-mode setting here would put dark-theme's light
  // text colors on those (still-light) backgrounds. Force light until screens
  // are made dark-mode aware.
  const theme = lightTheme;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <PaperProvider theme={theme}>
          <ThemeProvider value={navTheme}>
            <AuthProvider>
              {/* dangerouslySingular: pushing a screen that's already open (a double
                  tap, a tap registered twice) reuses it instead of stacking a copy
                  that makes Back look broken. Keyed by route + params. */}
              <Stack
                // SDK 58 makes the iOS 26 header transparent (Liquid Glass) with
                // content scrolling under it; our screens assume a solid header.
                screenOptions={{
                  headerShown: false,
                  headerBackButtonDisplayMode: 'minimal',
                  headerTransparent: false,
                  // iOS: dark status bar icons on our white headers; the green
                  // sign-in and waiting screens use light ones
                  // (below and in their own layouts).
                  statusBarStyle: 'dark',
                }}
              >
                <Stack.Screen name="(auth)" options={{ statusBarStyle: 'light' }} />
                <Stack.Screen name="(gate)" options={{ statusBarStyle: 'light' }} />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="pick" dangerouslySingular options={{ headerShown: true, title: 'Choose' }} />
                <Stack.Screen
                  name="event/[id]"
                  dangerouslySingular
                  options={{ headerShown: true, title: 'Event', headerTitle: titleWithGuide('carpool') }}
                />
                <Stack.Screen name="event/new" dangerouslySingular options={{ ...sheetOptions, title: 'New event' }} />
                <Stack.Screen name="event/edit/[id]" dangerouslySingular options={{ ...sheetOptions, title: 'Edit event' }} />
                <Stack.Screen name="event/workout/add" dangerouslySingular options={{ headerShown: true, title: 'Add workout', headerBackTitle: 'Back' }} />
                <Stack.Screen name="event/workout/[id]" dangerouslySingular options={{ headerShown: true, title: 'Check the workout', headerBackTitle: 'Back' }} />
                <Stack.Screen name="event/workout/item" options={{ headerShown: true, title: 'Exercise', headerBackTitle: 'Back' }} />
                <Stack.Screen name="settings" dangerouslySingular options={{ headerShown: true, title: 'Settings' }} />
                <Stack.Screen name="waiver" dangerouslySingular options={{ headerShown: true, title: 'Waiver and Terms', headerBackTitle: 'Back' }} />
                <Stack.Screen name="admin/index" dangerouslySingular options={{ headerShown: true, title: 'Admin' }} />
                <Stack.Screen name="admin/series/[id]" dangerouslySingular options={{ headerShown: true, title: 'Recurring event' }} />
                <Stack.Screen name="admin/access" dangerouslySingular options={{ headerShown: true, title: 'Member access', headerBackTitle: 'Back' }} />
                <Stack.Screen name="admin/activity" dangerouslySingular options={{ headerShown: true, title: 'Activity', headerBackTitle: 'Back' }} />
                <Stack.Screen name="admin/challenges/index" dangerouslySingular options={{ headerShown: true, title: 'Challenges', headerBackTitle: 'Back' }} />
                <Stack.Screen name="admin/challenges/[id]" dangerouslySingular options={{ headerShown: true, title: 'Challenge', headerBackTitle: 'Back' }} />
                <Stack.Screen name="benchmark/entry/[date]" dangerouslySingular options={{ headerShown: true, title: 'Benchmark' }} />
                <Stack.Screen name="benchmark/progress" dangerouslySingular options={{ headerShown: true, title: 'Progress' }} />
                <Stack.Screen name="benchmark/history" dangerouslySingular options={{ headerShown: true, title: 'Past benchmarks' }} />
                <Stack.Screen name="benchmark/coach/index" dangerouslySingular options={{ headerShown: true, title: 'Coach' }} />
                <Stack.Screen name="benchmark/coach/[uid]" dangerouslySingular options={{ headerShown: true, title: 'Member' }} />
              </Stack>
              {/* The "how it works" sheets, one at a time (src/guides/). */}
              <GuideHost />
              {/* Android; on iOS the Stack's statusBarStyle decides. */}
              <StatusBar style="dark" />
            </AuthProvider>
          </ThemeProvider>
        </PaperProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
