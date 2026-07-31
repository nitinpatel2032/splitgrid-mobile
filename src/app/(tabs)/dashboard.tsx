import React, { useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  FlatList,
  Alert,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useGroupInvitations, useRespondGroupInvitation } from '../../hooks/useExpenses';
import { PageHeader } from '../../ui/PageHeader';
import { THEME } from '../../ui/theme';
import { useCurrencyConversion } from '../../hooks/useCurrencyConversion';
import { readOfflineCache, writeOfflineCache } from '../../services/offlineCache';

export default function DashboardScreen() {
  const user = useAuthStore((state) => state.user);
  const router = useRouter();
  const { targetCurrency, convertMinor, formatDisplayMinor } = useCurrencyConversion();

  // Fetch groups list (which calculates the net balances)
  const { data: groups, isLoading: groupsLoading, refetch: refetchGroups } = useQuery({
    queryKey: ['groups'],
    queryFn: async () => {
      try {
        const { data } = await api.get('/groups');
        await writeOfflineCache('groups', data.data);
        return data.data;
      } catch (error: any) {
        if (!error.response) {
          const cached = await readOfflineCache<any[]>('groups');
          if (cached) return cached;
        }
        throw error;
      }
    },
  });

  // Fetch pending group invitations
  const { data: groupInvitations, refetch: refetchInvitations } = useGroupInvitations();
  const respondInvitationMutation = useRespondGroupInvitation();

  useEffect(() => {
    refetchGroups();
    refetchInvitations();
  }, []);

  const handleRespondInvitation = (membershipId: string, action: 'accept' | 'reject') => {
    respondInvitationMutation.mutate(
      { membershipId, action },
      {
        onSuccess: () => {
          Alert.alert('Success', `Group invitation ${action}ed!`);
          refetchGroups();
          refetchInvitations();
        },
        onError: (err: any) => {
          Alert.alert('Error', err.message || 'Failed to respond to invitation');
        },
      }
    );
  };

  // Fallback mocks if loading or server is offline for presentation
  const mockGroups = groups || [];

  const convertedGroups = mockGroups.map((group: any) => ({
    ...group,
    displayBalance: convertMinor(group.myNetBalance, group.baseCurrency),
  }));
  const hasCompleteConversion = convertedGroups.every((group: any) => typeof group.displayBalance === 'number');
  const totalOwedToMe = convertedGroups
    .filter((g: any) => typeof g.displayBalance === 'number' && g.displayBalance > 0)
    .reduce((acc: number, g: any) => acc + g.displayBalance, 0);

  const totalIOwe = convertedGroups
    .filter((g: any) => typeof g.displayBalance === 'number' && g.displayBalance < 0)
    .reduce((acc: number, g: any) => acc + Math.abs(g.displayBalance), 0);

  const netBalance = totalOwedToMe - totalIOwe;

  const renderGroupItem = ({ item }: any) => {
    const isPositive = item.myNetBalance >= 0;

    const GROUP_CATEGORY_ICONS: Record<string, string> = {
      trip: '✈️',
      home: '🏠',
      couple: '💑',
      event: '🎉',
      office: '💼',
      other: '📦',
    };
    const catIcon = GROUP_CATEGORY_ICONS[item.category] || '📦';
    const catLabel = item.category ? item.category.toUpperCase() : 'OTHER';

    return (
      <TouchableOpacity
        style={styles.groupCard}
        onPress={() => router.push(`/(group)/${item._id}`)}
      >
        <View style={styles.groupHeader}>
          <Text style={styles.categoryBadge}>{catIcon} {catLabel}</Text>
          <Text style={styles.memberCount}>{item.memberCount} members</Text>
        </View>
        <Text style={styles.groupName}>{item.name}</Text>

        <View style={styles.balanceRow}>
          <Text style={styles.balanceLabel}>Your Balance</Text>
          <Text
            style={[
              styles.balanceValue,
              { color: isPositive ? THEME.success : THEME.warning },
            ]}
          >
            {isPositive ? 'Owes you' : 'You owe'} {formatDisplayMinor(Math.abs(item.myNetBalance), item.baseCurrency)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Upper Profile and Quick Info Bar */}
      <PageHeader
        title={`Hello, ${user?.name || 'Nitin'}`}
        subtitle="Your shared expenses at a glance"
        right={(
          <View style={styles.topBarRight}>
            <TouchableOpacity style={styles.quickSplitIconBtn} onPress={() => router.push('/search')}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: THEME.accent }}>Search</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickSplitIconBtn} onPress={() => router.push('/bill-splitter')}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: THEME.accent }}>Quick Split</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.profileCircle} onPress={() => router.push('/profile')}>
              <Text style={{ color: '#ffffff', fontWeight: 'bold' }}>{user?.name ? user.name.substring(0, 1).toUpperCase() : 'N'}</Text>
            </TouchableOpacity>
          </View>
        )}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        onScrollEndDrag={() => {
          refetchGroups();
          refetchInvitations();
        }}
      >
        {/* Pending Group Invitations */}
        {groupInvitations && groupInvitations.length > 0 && (
          <View style={styles.invitationCard}>
            <Text style={styles.invitationTitle}>Group Invites ({groupInvitations.length})</Text>
            {groupInvitations.map((inv: any) => (
              <View key={inv.membershipId} style={styles.invitationRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.invitationGroupName}>{inv.group?.name || 'New Group'}</Text>
                  <Text style={styles.invitationMeta}>
                    {inv.group?.category?.toUpperCase()} • currency: {inv.group?.baseCurrency}
                  </Text>
                </View>
                <View style={styles.invitationActions}>
                  <TouchableOpacity
                    style={[styles.invitationBtn, styles.acceptBtn]}
                    onPress={() => handleRespondInvitation(inv.membershipId, 'accept')}
                  >
                    <Text style={styles.acceptBtnText}>Join</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.invitationBtn, styles.declineBtn]}
                    onPress={() => handleRespondInvitation(inv.membershipId, 'reject')}
                  >
                    <Text style={styles.declineBtnText}>Ignore</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Core Net Balance Summary Card */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Overall Net Balance</Text>
          <Text
            style={[
              styles.summaryValue,
              { color: netBalance >= 0 ? THEME.success : THEME.warning },
            ]}
          >
            {hasCompleteConversion
              ? `${netBalance >= 0 ? '+' : '-'}${formatDisplayMinor(Math.abs(netBalance), targetCurrency)}`
              : 'Rates unavailable'}
          </Text>

          <View style={styles.summarySplit}>
            <View style={styles.splitBox}>
              <Text style={styles.splitLabel}>You are owed</Text>
              <Text style={[styles.splitValue, { color: THEME.success }]}>
                {hasCompleteConversion ? formatDisplayMinor(totalOwedToMe, targetCurrency) : '—'}
              </Text>
            </View>
            <View style={styles.dividerLine} />
            <View style={styles.splitBox}>
              <Text style={styles.splitLabel}>You owe</Text>
              <Text style={[styles.splitValue, { color: THEME.warning }]}>
                {hasCompleteConversion ? formatDisplayMinor(totalIOwe, targetCurrency) : '—'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.settlementLink}
            onPress={() => router.push('/(settlement)/history')}
          >
            <Text style={styles.settlementLinkText}>🧾 View Settlement History</Text>
          </TouchableOpacity>
        </View>

        {/* Groups List */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Active Groups</Text>
          <TouchableOpacity onPress={() => router.push('/(group)/create')}>
            <Text style={styles.createLink}>+ New Group</Text>
          </TouchableOpacity>
        </View>

        {groupsLoading ? (
          <ActivityIndicator color={THEME.accent} size="small" style={{ marginVertical: 20 }} />
        ) : (
          <FlatList
            data={mockGroups}
            keyExtractor={(item) => item._id}
            renderItem={renderGroupItem}
            scrollEnabled={false}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Text style={styles.emptyStateText}>No active groups. Create one to get started!</Text>
              </View>
            }
          />
        )}
      </ScrollView>

      {/* Floating Add Expense trigger button */}
      {mockGroups.some((group: any) => !group.isClosed) && (
        <TouchableOpacity style={styles.fab} onPress={() => router.push('/(expense)/add')}>
          <Text style={styles.fabText}>+</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    backgroundColor: THEME.card,
  },
  welcomeText: {
    color: THEME.textMuted,
    fontSize: 14,
  },
  userName: {
    color: THEME.text,
    fontSize: 20,
    fontWeight: 'bold',
  },
  profileCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: THEME.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBtnText: {
    color: THEME.accent,
    fontSize: 22,
    fontWeight: 'bold',
    marginTop: -2,
  },
  scrollContent: {
    padding: 16,
  },
  invitationCard: {
    backgroundColor: THEME.card,
    borderColor: THEME.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  invitationTitle: {
    color: THEME.accent,
    fontSize: 13,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    marginBottom: 10,
    letterSpacing: 0.5,
  },
  invitationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: THEME.border,
  },
  invitationGroupName: {
    color: THEME.text,
    fontWeight: 'bold',
    fontSize: 15,
  },
  invitationMeta: {
    color: THEME.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  invitationActions: {
    flexDirection: 'row',
  },
  invitationBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 4,
    marginLeft: 6,
  },
  acceptBtn: {
    backgroundColor: THEME.accent,
  },
  acceptBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  declineBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: THEME.danger,
  },
  declineBtnText: {
    color: THEME.danger,
    fontSize: 12,
    fontWeight: 'bold',
  },
  summaryCard: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 20,
    alignItems: 'center',
    marginBottom: 20,
  },
  summaryTitle: {
    color: THEME.textMuted,
    fontSize: 14,
    fontWeight: '500',
  },
  summaryValue: {
    fontSize: 32,
    fontWeight: 'bold',
    marginVertical: 10,
  },
  summarySplit: {
    flexDirection: 'row',
    marginTop: 15,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    paddingTop: 15,
    width: '100%',
  },
  splitBox: {
    flex: 1,
    alignItems: 'center',
  },
  splitLabel: {
    color: THEME.textMuted,
    fontSize: 12,
    marginBottom: 4,
  },
  splitValue: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  dividerLine: {
    width: 1,
    backgroundColor: THEME.border,
    height: '100%',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    color: THEME.text,
    fontSize: 18,
    fontWeight: 'bold',
  },
  createLink: {
    color: THEME.accent,
    fontWeight: 'bold',
  },
  groupCard: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 16,
    marginBottom: 12,
  },
  groupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryBadge: {
    color: THEME.accent,
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
    backgroundColor: 'rgba(20, 184, 166, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  memberCount: {
    color: THEME.textMuted,
    fontSize: 12,
  },
  groupName: {
    color: THEME.text,
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    paddingTop: 10,
  },
  balanceLabel: {
    color: THEME.textMuted,
    fontSize: 12,
  },
  balanceValue: {
    fontWeight: 'bold',
    fontSize: 13,
  },
  emptyState: {
    padding: 40,
    alignItems: 'center',
  },
  emptyStateText: {
    color: THEME.textMuted,
    textAlign: 'center',
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    backgroundColor: THEME.primary,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
  },
  fabText: {
    color: '#ffffff',
    fontSize: 32,
    fontWeight: 'bold',
    marginTop: -2,
  },
  settlementLink: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    alignItems: 'center',
  },
  settlementLinkText: {
    color: THEME.accent,
    fontSize: 13,
    fontWeight: '600',
  },
  quickSplitIconBtn: {
    borderColor: 'rgba(20, 184, 166, 0.4)',
    borderWidth: 1,
    borderRadius: 15,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: 'rgba(20, 184, 166, 0.1)',
  },
});
