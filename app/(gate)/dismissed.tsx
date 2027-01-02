import { Text } from 'react-native-paper';
import { AuthScreen } from '@/src/components/AuthScreen';
import { AppButton } from '@/src/components/AppButton';
import { useSignOut } from '@/src/hooks/useSignOut';

/** A coach pressed Dismiss on their request to join. Restore sends them back to pending. */
export default function Dismissed() {
  const signOut = useSignOut();
  return (
    <AuthScreen
      title="Not approved"
      footer={
        <AppButton variant="text" onPress={signOut} tone="onDark">
          Sign out
        </AppButton>
      }
    >
      <Text>Your request to join 313 Tribe wasn’t approved. If you think that’s a mistake, please talk to a coach.</Text>
    </AuthScreen>
  );
}
