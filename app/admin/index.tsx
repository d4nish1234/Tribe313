import { ScrollView } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/src/contexts/AuthContext';
import { CarpoolSection } from '@/src/components/admin/CarpoolSection';
import { ApprovalsSection } from '@/src/components/admin/ApprovalsSection';
import { RecurringSection } from '@/src/components/admin/RecurringSection';
import { CardBox, CardRow, SectionHeader, cardStyles } from '@/src/components/Cards';

/** Admin tools in one place: carpool pickup points, recurring events, then membership approvals. */
export default function Admin() {
  const { isAdmin } = useAuth();
  const insets = useSafeAreaInsets();
  if (!isAdmin) return <Redirect href="/" />;
  return (
    <ScrollView contentContainerStyle={[cardStyles.content, { paddingBottom: 40 + insets.bottom }]}>
      <CarpoolSection />
      <RecurringSection />
      <ApprovalsSection />
      <SectionHeader title="Members" />
      <CardBox>
        <CardRow
          first
          title="Member access"
          subtitle="Who can use Benchmark and Challenge"
          onPress={() => router.push('/admin/access')}
        />
        <CardRow
          title="Activity"
          subtitle="Who has used the app in the last 4 weeks"
          onPress={() => router.push('/admin/activity')}
        />
      </CardBox>
    </ScrollView>
  );
}
