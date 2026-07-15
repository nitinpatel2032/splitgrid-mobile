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

const THEME = {
  background: '#0F0F1A',
  card: '#171725',
  border: '#292942',
  primary: '#6366F1',
  accent: '#14B8A6',
  text: '#F3F4F6',
  textMuted: '#9CA3AF',
  success: '#10B981',
  warning: '#F59E0B',
  danger: '#EF4444',
};

export default function DashboardScreen() {
  const user = useAuthStore((state) => state.user);
  const router = useRouter();

  // Fetch groups list (which calculates the net balances)
  const { data: groups, isLoading: groupsLoading, refetch: refetchGroups } = useQuery({
    queryKey: ['groups'],
    queryFn: async () => {
      const { data } = await api.get('/groups');
      return data.data;
    },
  });

  // Fetch pending group invitations
  const { data: groupInvitations, refetch: refetchInvitations } = useGroupInvitations();
  const respondInvitationMutation = useRespondGroupInvitation();

  const { data: analytics, refetch: refetchAnalytics } = useQuery({
    queryKey: ['user-analytics'],
    queryFn: async () => {
      const { data } = await api.get('/users/me/analytics');
      return data.data;
    },
    enabled: !!user,
  });

  useEffect(() => {
    refetchGroups();
    refetchInvitations();
    refetchAnalytics();
  }, []);

  const handleRespondInvitation = (membershipId: string, action: 'accept' | 'reject') => {
    respondInvitationMutation.mutate(
      { membershipId, action },
      {
        onSuccess: () => {
          Alert.alert('Success', `Group invitation ${action}ed!`);
          refetchGroups();
          refetchInvitations();
          refetchAnalytics();
        },
        onError: (err: any) => {
          Alert.alert('Error', err.message || 'Failed to respond to invitation');
        },
      }
    );
  };

  // Fallback mocks if loading or server is offline for presentation
  const mockGroups = groups || [];

  const totalOwedToMe = mockGroups
    .filter((g: any) => g.myNetBalance > 0)
    .reduce((acc: number, g: any) => acc + g.myNetBalance, 0);

  const totalIOwe = mockGroups
    .filter((g: any) => g.myNetBalance < 0)
    .reduce((acc: number, g: any) => acc + Math.abs(g.myNetBalance), 0);

  const netBalance = totalOwedToMe - totalIOwe;

  const renderGroupItem = ({ item }: any) => {
    const isPositive = item.myNetBalance >= 0;
    const absBalance = Math.abs(item.myNetBalance / 100).toFixed(2);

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
            {isPositive ? 'Owes you' : 'You owe'} ₹{absBalance}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Upper Profile and Quick Info Bar */}
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.welcomeText}>Hello,</Text>
          <Text style={styles.userName}>{user?.name || 'Nitin'}</Text>
        </View>
        <TouchableOpacity style={styles.quickSplitIconBtn} onPress={() => router.push('/bill-splitter')}>
          <Text style={{ fontSize: 13, fontWeight: 'bold', color: THEME.accent }}>🧮 Quick Split</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.profileCircle, { marginLeft: 12 }]} onPress={() => router.push('/profile')}>
          <Text style={{ color: '#ffffff', fontWeight: 'bold' }}>
            {user?.name ? user.name.substring(0, 1).toUpperCase() : 'N'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        onScrollEndDrag={() => {
          refetchGroups();
          refetchInvitations();
          refetchAnalytics();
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
            {netBalance >= 0 ? '+' : '-'}₹{Math.abs(netBalance / 100).toFixed(2)}
          </Text>

          <View style={styles.summarySplit}>
            <View style={styles.splitBox}>
              <Text style={styles.splitLabel}>You are owed</Text>
              <Text style={[styles.splitValue, { color: THEME.success }]}>
                ₹{(totalOwedToMe / 100).toFixed(2)}
              </Text>
            </View>
            <View style={styles.dividerLine} />
            <View style={styles.splitBox}>
              <Text style={styles.splitLabel}>You owe</Text>
              <Text style={[styles.splitValue, { color: THEME.warning }]}>
                ₹{(totalIOwe / 100).toFixed(2)}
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

        {/* Unified Spending Analysis Card */}
        {analytics && analytics.totalPersonalSpending > 0 && (
          <View style={[styles.summaryCard, { marginTop: 16 }]}>
            <Text style={styles.summaryTitle}>Monthly Personal Spending 📊</Text>
            <Text style={styles.summaryValueText}>
              ₹{(analytics.totalPersonalSpending / 100).toFixed(2)}
            </Text>
            
            <Text style={[styles.analyticsSubHeader, { marginTop: 12, marginBottom: 8 }]}>
              Spending by Category
            </Text>
            {analytics.categoryBreakdown?.map((item: any) => {
              const CATEGORY_LABELS: Record<string, string> = {
                dining: 'Food 🍔',
                travel: 'Travel ✈️',
                groceries: 'Groceries 🛒',
                rent: 'Rent 🏠',
                entertainment: 'Entertainment 🍿',
                other: 'Other 📦',
              };
              const label = CATEGORY_LABELS[item.category] || item.category;
              return (
                <View key={item.category} style={{ marginBottom: 10 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 }}>
                    <Text style={{ color: THEME.text, fontSize: 12, fontWeight: '500' }}>{label}</Text>
                    <Text style={{ color: THEME.textMuted, fontSize: 11 }}>
                      ₹{(item.amount / 100).toFixed(2)} ({item.percentage.toFixed(0)}%)
                    </Text>
                  </View>
                  <View style={styles.barBg}>
                    <View style={[styles.barFill, { width: `${item.percentage}%`, backgroundColor: THEME.accent }]} />
                  </View>
                </View>
              );
            })}

            {/* Monthly Trend List */}
            {analytics.monthlyTrend && analytics.monthlyTrend.length > 0 && (
              <>
                <Text style={[styles.analyticsSubHeader, { marginTop: 12, marginBottom: 8 }]}>
                  Monthly Trend
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: 'row' }}>
                  {analytics.monthlyTrend.map((item: any) => (
                    <View key={item.month} style={styles.trendBox}>
                      <Text style={styles.trendMonth}>{item.month}</Text>
                      <Text style={styles.trendVal}>₹{(item.amount / 100).toFixed(0)}</Text>
                    </View>
                  ))}
                </ScrollView>
              </>
            )}
          </View>
        )}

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
      <TouchableOpacity style={styles.fab} onPress={() => router.push('/(expense)/add')}>
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>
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
  summaryValueText: {
    color: THEME.text,
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  analyticsSubHeader: {
    fontSize: 12,
    color: THEME.textMuted,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  barBg: {
    height: 6,
    backgroundColor: THEME.background,
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: 6,
    borderRadius: 3,
  },
  trendBox: {
    backgroundColor: THEME.background,
    borderColor: THEME.border,
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginRight: 8,
    minWidth: 80,
    alignItems: 'center',
  },
  trendMonth: {
    color: THEME.textMuted,
    fontSize: 10,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  trendVal: {
    color: THEME.accent,
    fontSize: 13,
    fontWeight: 'bold',
    marginTop: 4,
  },
});
