import { useState } from 'react';
import { Text } from 'react-native-paper';
import { auth } from '@/src/firebase/config';
import { AuthScreen } from '@/src/components/AuthScreen';
import { AppButton } from '@/src/components/AppButton';
import { useSignOut } from '@/src/hooks/useSignOut';

export default function Pending() {
  const signOut = useSignOut();
  const [refreshing, setRefreshing] = useState(false);

  async function onRefresh() {
    setRefreshing(true);
    try {
      await auth.currentUser?.reload();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <AuthScreen
      title="Pending review"
      refreshing={refreshing}
      onRefresh={onRefresh}
      footer={
        <AppButton variant="text" onPress={signOut} tone="onDark">
          Sign out
        </AppButton>
      }
    >
      <Text>
        Your account is awaiting admin approval. You&apos;ll be notified when you&apos;re let in. Pull down to check
        for updates.
      </Text>
    </AuthScreen>
  );
}
