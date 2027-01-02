import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '@/src/contexts/AuthContext';
import { gateScreen } from '@/src/lib/gate';

export default function Index() {
  const { loading, firebaseUser, appUser, emailVerified } = useAuth();

  const to = loading ? null : gateScreen({ signedIn: !!firebaseUser, emailVerified, appUser });

  if (!to) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }
  return <Redirect href={to} />;
}
