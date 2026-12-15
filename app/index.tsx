import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '@/src/contexts/AuthContext';
import { needsTerms } from '@/src/lib/terms';

export default function Index() {
  const { loading, firebaseUser, appUser, emailVerified } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  if (!firebaseUser) return <Redirect href="/login" />;
  if (!emailVerified) return <Redirect href="/verify" />;
  if (!appUser) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }
  if (appUser.status === 'evicted') return <Redirect href="/evicted" />;
  if (needsTerms(appUser)) return <Redirect href="/terms" />;
  if (appUser.status === 'pending') return <Redirect href="/pending" />;
  return <Redirect href="/training" />;
}
