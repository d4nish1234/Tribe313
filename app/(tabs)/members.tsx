import { useMemo, useState, type ReactNode } from 'react';
import { Alert, SectionList, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Dialog, Icon, IconButton, Menu, Portal, Searchbar, Text } from 'react-native-paper';
import { useAuth } from '@/src/contexts/AuthContext';
import { useMembers } from '@/src/hooks/useMembers';
import { deactivateUser, demoteAdmin, promoteAdmin, reinstateUser } from '@/src/firebase/fn';
import { BadgeList } from '@/src/components/BadgeList';
import { palette } from '@/src/theme';
import { CardRow, CardSlice, SectionHeader, cardStyles } from '@/src/components/Cards';
import type { AppUser } from '@/src/types';
import { groupMembers, type MemberSort } from '@/src/lib/members';
import { SegmentedToggle } from '@/src/components/SegmentedToggle';
import { shortDate } from '@/src/lib/dates';
import { errorMessage } from '@/src/lib/errors';
import { AppButton } from '@/src/components/AppButton';
import { AccessSheet } from '@/src/components/admin/AccessSheet';
import { accessLine, accessOf } from '@/src/lib/access';

export default function Members() {
  const { isAdmin, firebaseUser } = useAuth();
  // Only coaches see evicted people (and pending ones are in Approvals), so
  // members' phones only download approved members.
  const { loading, members } = useMembers(isAdmin);
  const [sort, setSort] = useState<MemberSort>('name');
  const [confirm, setConfirm] = useState<AppUser | null>(null);
  const [reinstate, setReinstate] = useState<AppUser | null>(null);
  const [adminAction, setAdminAction] = useState<{ user: AppUser; type: 'promote' | 'demote' } | null>(null);
  const [menuUid, setMenuUid] = useState<string | null>(null);
  // Whose access sheet is open; read from the live list so the switches follow saves.
  const [accessUid, setAccessUid] = useState<string | null>(null);
  const accessUser = accessUid ? (members.find((m) => m.uid === accessUid) ?? null) : null;
  const [busy, setBusy] = useState(false);

  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const groups = useMemo(() => groupMembers(members, { query, sort, isAdmin }), [members, query, sort, isAdmin]);

  async function remove() {
    if (!confirm) return;
    setBusy(true);
    try {
      await deactivateUser({ uid: confirm.uid });
      setConfirm(null);
    } catch (e: any) {
      Alert.alert('Couldn’t remove them', errorMessage(e, 'Check your internet and try again.'));
    } finally {
      setBusy(false);
    }
  }

  async function doReinstate() {
    if (!reinstate) return;
    setBusy(true);
    try {
      await reinstateUser({ uid: reinstate.uid });
      setReinstate(null);
    } catch (e: any) {
      Alert.alert('Couldn’t reinstate them', errorMessage(e, 'Check your internet and try again.'));
    } finally {
      setBusy(false);
    }
  }

  async function doAdminAction() {
    if (!adminAction) return;
    setBusy(true);
    try {
      if (adminAction.type === 'promote') {
        await promoteAdmin({ uid: adminAction.user.uid });
      } else {
        await demoteAdmin({ uid: adminAction.user.uid });
      }
      setAdminAction(null);
    } catch (e: any) {
      Alert.alert('Couldn’t change that', errorMessage(e, 'Check your internet and try again.'));
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  function renderMember(item: AppUser, i: number) {
    const isEvicted = item.status === 'evicted';
    const missed = item.missedEventCount ?? 0;
    const showAlert = isAdmin && missed >= 2 && !isEvicted;
    const last = item.lastAttendedAt?.toDate?.();
    const isSelf = item.uid === firebaseUser?.uid;
    const canEvict = !isSelf && !item.isAdmin;
    const canDemote = !isSelf && item.isAdmin && !item.isSeedAdmin;
    const canPromote = !item.isAdmin;
    // Coaches always have everything, so only members get switches.
    const canAccess = !item.isAdmin && item.status === 'approved';

    let right: ReactNode = null;
    if (isAdmin && isEvicted) {
      right = (
        <IconButton
          icon="account-reactivate"
          iconColor={palette.primary}
          accessibilityLabel={`Reinstate ${item.firstName}`}
          onPress={() => setReinstate(item)}
        />
      );
    } else if (isAdmin && (canEvict || canPromote || canDemote || canAccess)) {
      right = (
        <Menu
          visible={menuUid === item.uid}
          onDismiss={() => setMenuUid(null)}
          anchor={
            <IconButton
              icon="dots-vertical"
              accessibilityLabel={`Actions for ${item.firstName}`}
              onPress={() => setMenuUid(item.uid)}
            />
          }
        >
          {canAccess && (
            <Menu.Item
              leadingIcon="toggle-switch-outline"
              title="Access"
              onPress={() => {
                setMenuUid(null);
                setAccessUid(item.uid);
              }}
            />
          )}
          {canPromote && (
            <Menu.Item
              leadingIcon="shield-account"
              title="Make admin"
              onPress={() => {
                setMenuUid(null);
                setAdminAction({ user: item, type: 'promote' });
              }}
            />
          )}
          {canDemote && (
            <Menu.Item
              leadingIcon="shield-off"
              title="Remove admin"
              onPress={() => {
                setMenuUid(null);
                setAdminAction({ user: item, type: 'demote' });
              }}
            />
          )}
          {canEvict && (
            <Menu.Item
              leadingIcon="account-remove"
              title="Remove member"
              titleStyle={{ color: palette.danger }}
              onPress={() => {
                setMenuUid(null);
                setConfirm(item);
              }}
            />
          )}
        </Menu>
      );
    }

    return (
      <CardRow
        key={item.uid}
        first={i === 0}
        dim={isEvicted}
        title={`${item.firstName} ${item.lastName}`}
        subtitle={
          <>
            {isAdmin && !!item.email && (
              <Text selectable numberOfLines={1} style={cardStyles.muted}>
                {item.email}
              </Text>
            )}
            {isAdmin && canAccess && <Text style={cardStyles.muted}>{accessLine(accessOf(item))}</Text>}
            {isAdmin && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                {showAlert ? <Icon source="alert-circle" color={palette.danger} size={14} /> : null}
                <Text style={[cardStyles.muted, showAlert && { color: palette.danger }]}>
                  {last ? `Last attended ${shortDate(last, true)}` : 'No attendance on record'}
                  {missed > 0 && !isEvicted ? ` · missed ${missed}` : ''}
                </Text>
              </View>
            )}
            {!isEvicted && (item.badges?.length ?? 0) > 0 ? (
              <View style={{ marginTop: 4 }}>
                <BadgeList badges={item.badges ?? []} compact />
              </View>
            ) : null}
          </>
        }
        right={right}
      />
    );
  }

  // Evicted and Demo accounts fold away (closed to start). While searching they
  // open by themselves so a match is never hidden inside a closed section.
  const searching = !!query.trim();
  const sections = [
    { key: 'admins', title: 'Admins', all: groups.admins },
    { key: 'members', title: 'Members', all: groups.members },
    { key: 'evicted', title: 'Evicted', all: groups.evicted, collapsible: true },
    { key: 'demo', title: 'Demo accounts', all: groups.demo, collapsible: true },
  ]
    .filter((g) => g.all.length > 0)
    .map((g) => {
      const open = !g.collapsible || searching || !!expanded[g.key];
      return { ...g, open, data: open ? g.all : [] };
    });

  return (
    <View style={{ flex: 1 }}>
      {/* Pinned above the list so search stays in reach while scrolling. */}
      <View style={[styles.controls, { paddingBottom: 4 }]}>
        <Searchbar
          placeholder={isAdmin ? 'Search by name or email' : 'Search by name'}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          autoCapitalize="none"
        />
        {/* Sorting by attendance is an admin tool; members just see A–Z. */}
        {isAdmin ? (
          <SegmentedToggle<MemberSort>
            value={sort}
            onChange={setSort}
            options={[
              { value: 'name', label: 'Name' },
              { value: 'lastAttended', label: 'Last attended' },
            ]}
          />
        ) : null}
      </View>
      {/* Virtualised: only rows near the screen are drawn, so a long roster stays fast. */}
      <SectionList
        sections={sections}
        keyExtractor={(u) => u.uid}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionGap}>
            <SectionHeader
              title={`${section.title} · ${section.all.length}`}
              open={section.open}
              onToggle={
                section.collapsible && !searching
                  ? () => setExpanded((e) => ({ ...e, [section.key]: !e[section.key] }))
                  : undefined
              }
            />
          </View>
        )}
        renderItem={({ item, index, section }) => (
          <CardSlice first={index === 0} last={index === section.data.length - 1}>
            {renderMember(item, index)}
          </CardSlice>
        )}
        ListEmptyComponent={
          <Text style={[cardStyles.muted, { paddingTop: 12 }]}>
            {query.trim() ? `No one matches “${query.trim()}”.` : 'No members yet.'}
          </Text>
        }
      />
      <Portal>
        <Dialog visible={!!confirm} onDismiss={() => setConfirm(null)}>
          <Dialog.Title>Remove member?</Dialog.Title>
          <Dialog.Content>
            <Text>
              {confirm?.firstName} {confirm?.lastName} will be marked evicted. They can rejoin by
              attending a future session.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <AppButton variant="text" onPress={() => setConfirm(null)} disabled={busy}>
              Cancel
            </AppButton>
            <AppButton variant="text" onPress={remove} loading={busy} tone="danger">
              Remove
            </AppButton>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={!!reinstate} onDismiss={() => setReinstate(null)}>
          <Dialog.Title>Reinstate member?</Dialog.Title>
          <Dialog.Content>
            <Text>
              {reinstate?.firstName} {reinstate?.lastName} will be restored as an active member.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <AppButton variant="text" onPress={() => setReinstate(null)} disabled={busy}>
              Cancel
            </AppButton>
            <AppButton variant="text" onPress={doReinstate} loading={busy}>
              Reinstate
            </AppButton>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={!!adminAction} onDismiss={() => setAdminAction(null)}>
          <Dialog.Title>
            {adminAction?.type === 'promote' ? 'Make admin?' : 'Remove admin?'}
          </Dialog.Title>
          <Dialog.Content>
            <Text>
              {adminAction?.type === 'promote'
                ? `${adminAction?.user.firstName} ${adminAction?.user.lastName} will be able to manage members, events, and approvals.`
                : `${adminAction?.user.firstName} ${adminAction?.user.lastName} will lose admin access.`}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <AppButton variant="text" onPress={() => setAdminAction(null)} disabled={busy}>
              Cancel
            </AppButton>
            <AppButton
              variant="text"
              onPress={doAdminAction}
              loading={busy}
              tone={adminAction?.type === 'demote' ? 'danger' : 'default'}
            >
              {adminAction?.type === 'promote' ? 'Make admin' : 'Remove admin'}
            </AppButton>
          </Dialog.Actions>
        </Dialog>
      </Portal>
      <AccessSheet user={accessUser} onClose={() => setAccessUid(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { paddingHorizontal: 16, paddingTop: 16, gap: 12, width: '100%', maxWidth: 560, alignSelf: 'center' },
  list: { paddingHorizontal: 16, paddingBottom: 40, width: '100%', maxWidth: 560, alignSelf: 'center' },
  sectionGap: { paddingTop: 16, paddingBottom: 8 },
});
