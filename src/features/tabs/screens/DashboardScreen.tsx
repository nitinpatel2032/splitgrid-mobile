import React from 'react';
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
import { api } from '../../../services/api';
import { useAuthStore } from '../../../store/authStore';
import { useGroupInvitations, useRespondGroupInvitation } from '../../../hooks/useExpenses';
import { PageHeader } from '../../../ui/PageHeader';

import { useCurrencyConversion } from '../../../hooks/useCurrencyConversion';
import { readOfflineCache, writeOfflineCache } from '../../../services/offlineCache';
import { createStyles } from './dashboard.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

export default function DashboardScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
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
      personal: '👤', family: '👪', friends: '🤝', project: '📋',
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
              { color: isPositive ? theme.success : theme.warning },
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
        title="SplitGrid"
        right={(
          <View style={styles.topBarRight}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Search" style={styles.quickSplitIconBtn} onPress={() => router.push('/search')}>
              <Text style={{ fontSize: 18, fontWeight: 'bold', color: theme.accent }}>{'\uD83D\uDD0D'}</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Open Quick Split" style={styles.quickSplitIconBtn} onPress={() => router.push('/bill-splitter')}>
              <Text style={{ fontSize: 11, fontWeight: 'bold', color: theme.accent }}>Quick Split</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Open profile" style={styles.profileCircle} onPress={() => router.push('/profile')}>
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
              { color: netBalance >= 0 ? theme.success : theme.warning },
            ]}
          >
            {hasCompleteConversion
              ? `${netBalance >= 0 ? '+' : '-'}${formatDisplayMinor(Math.abs(netBalance), targetCurrency)}`
              : 'Rates unavailable'}
          </Text>

          <View style={styles.summarySplit}>
            <View style={styles.splitBox}>
              <Text style={styles.splitLabel}>You are owed</Text>
              <Text style={[styles.splitValue, { color: theme.success }]}>
                {hasCompleteConversion ? formatDisplayMinor(totalOwedToMe, targetCurrency) : '—'}
              </Text>
            </View>
            <View style={styles.dividerLine} />
            <View style={styles.splitBox}>
              <Text style={styles.splitLabel}>You owe</Text>
              <Text style={[styles.splitValue, { color: theme.warning }]}>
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
          <ActivityIndicator color={theme.accent} size="small" style={{ marginVertical: 20 }} />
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
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Add expense" style={styles.fab} onPress={() => router.push('/(expense)/add')}>
          <Text style={styles.fabText}>+</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
