import React from 'react';
import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';

import { createStyles } from '../screens/[id].styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

export function GroupBalancesTab({ model }: { model: any }) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { mockGroup, formatDisplayMinor, mockBalances, openMemberProfile, handleMemberLongPress, currentUser, sendReminderMutation, settlementPlan, router, groupId, categoryAnalytics, contributorAnalytics } = model;
  return         <ScrollView contentContainerStyle={styles.listContent}>
          {/* Monthly Budget Card */}
          {mockGroup.monthlyBudget > 0 && (() => {
            const spent = mockGroup.monthlySpending || 0;
            const budget = mockGroup.monthlyBudget || 0;
            const percentage = budget > 0 ? (spent / budget) * 100 : 0;
            
            // Calculate progress bar color and alarm messages
            let barColor = theme.accent;
            let message = '';
            
            if (percentage >= 100) {
              barColor = theme.danger;
              message = '🚨 Monthly budget limit exceeded!';
            } else if (percentage >= 80) {
              barColor = theme.warning;
              message = '⚠️ Approaching monthly budget limit!';
            }

            return (
              <View style={styles.budgetCardContainer}>
                <View style={styles.budgetHeaderRow}>
                  <Text style={styles.budgetCardTitle}>Monthly Budget Progress</Text>
                  <Text style={[styles.budgetTextHighlight, { color: barColor }]}>
                    {percentage.toFixed(0)}%
                  </Text>
                </View>
                
                <Text style={styles.budgetCardSpendingText}>
                  Spent: {formatDisplayMinor(spent, mockGroup.baseCurrency)} of {formatDisplayMinor(budget, mockGroup.baseCurrency)}
                </Text>
                
                <View style={styles.budgetBarBackground}>
                  <View
                    style={[
                      styles.budgetBarFill,
                      { width: `${Math.min(percentage, 100)}%`, backgroundColor: barColor }
                    ]}
                  />
                </View>

                {message ? (
                  <Text style={[styles.budgetWarningMessage, { color: barColor }]}>
                    {message}
                  </Text>
                ) : null}
              </View>
            );
          })()}

          {/* Net balances per member */}
          <Text style={styles.sectionTitle}>Member Balances</Text>
          <View style={styles.membersListContainer}>
            {(mockBalances.netBalances || []).map((nb: any) => (
              <View key={nb.userId} style={styles.memberItem}>
                <TouchableOpacity
                  style={styles.memberProfileTarget}
                  onPress={() => openMemberProfile({ id: nb.userId, name: nb.name })}
                  onLongPress={() => handleMemberLongPress({ id: nb.userId, name: nb.name })}
                  delayLongPress={350}
                >
                  <View style={[styles.memberAvatar, { backgroundColor: nb.balance >= 0 ? theme.success : theme.danger, opacity: 0.85 }]}>
                    <Text style={styles.memberAvatarText}>{(nb.name || 'U').substring(0, 2).toUpperCase()}</Text>
                  </View>
                  <View style={styles.memberInfo}>
                    <Text style={styles.memberName}>{nb.name}</Text>
                    <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                      {nb.balance >= 0 ? 'Gets back' : 'Owes'}
                    </Text>
                  </View>
                </TouchableOpacity>
                <Text style={[styles.memberName, { color: nb.balance >= 0 ? theme.success : theme.danger }]}>
                  {nb.balance >= 0 ? '+' : '-'}{formatDisplayMinor(Math.abs(nb.balance), mockGroup.baseCurrency)}
                </Text>
                {nb.balance < 0 && nb.userId !== currentUser?.id && mockGroup.myNetBalance > 0 && (
                  <TouchableOpacity
                    style={styles.remindButton}
                    disabled={sendReminderMutation.isPending}
                    onPress={() => Alert.alert(
                      'Send payment reminder?',
                      `Send ${nb.name} a reminder for this group balance?`,
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Send reminder',
                          onPress: () => sendReminderMutation.mutate(
                            { toUserId: nb.userId },
                            {
                              onSuccess: () => Alert.alert('Reminder sent', `${nb.name} has been notified.`),
                              onError: (error: any) => Alert.alert('Could not send reminder', error.response?.data?.error || error.message),
                            },
                          ),
                        },
                      ],
                    )}
                  >
                    <Text style={styles.remindButtonText}>Remind</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>

          {settlementPlan?.suggestedTransfers?.length > 0 && (
            <View style={styles.settlementPlanCard}>
              <View style={styles.planHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.settingsTitle}>Recommended Settlement Plan</Text>
                  <Text style={styles.settingsSubtitle}>{settlementPlan.transferCount} payment{settlementPlan.transferCount === 1 ? '' : 's'} will bring every balance to zero.</Text>
                </View>
                <View style={styles.zeroBadge}><Text style={styles.zeroBadgeText}>→ ₹0</Text></View>
              </View>
              {settlementPlan.suggestedTransfers.map((transfer: any, index: number) => (
                <TouchableOpacity
                  key={`${transfer.fromUserId}-${transfer.toUserId}-${index}`}
                  style={styles.planTransfer}
                  onPress={() => router.push({
                    pathname: '/(settlement)/add',
                    params: {
                      groupId,
                      from: transfer.fromUserId,
                      fromName: transfer.fromName,
                      to: transfer.toUserId,
                      toName: transfer.toName,
                      amount: String(transfer.amount),
                      currency: transfer.currency,
                    },
                  })}
                >
                  <Text style={styles.planNames}>{transfer.fromName} → {transfer.toName}</Text>
                  <Text style={styles.planAmount}>{formatDisplayMinor(transfer.amount, transfer.currency)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Simplified Debts */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, marginBottom: 2 }}>
            <Text style={styles.sectionTitle}>Simplified Debts</Text>
            <TouchableOpacity
              onPress={() =>
                router.push({
                  pathname: '/(settlement)/history',
                  params: { groupId, groupName: mockGroup.name, currency: mockGroup.baseCurrency || 'INR' },
                })
              }
            >
              <Text style={{ color: theme.accent, fontSize: 13, fontWeight: 'bold' }}>🧾 History</Text>
            </TouchableOpacity>
          </View>
          {mockBalances.simplifiedDebts.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>Everything is fully settled! 🎉</Text>
            </View>
          ) : (
            mockBalances.simplifiedDebts.map((debt: any, index: number) => (
              <View key={index} style={styles.debtCard}>
                <View style={styles.debtHeader}>
                  <Text style={styles.debtUser}>{debt.fromName}</Text>
                  <Text style={styles.debtArrow}>owes</Text>
                  <Text style={styles.debtUser}>{debt.toName}</Text>
                </View>
                <View style={styles.debtActionRow}>
              <Text style={styles.debtAmount}>{formatDisplayMinor(debt.amount, mockGroup.baseCurrency)}</Text>
                  <TouchableOpacity
                    style={styles.settleButton}
                    onPress={() => {
                      const recipientMember = mockGroup.members?.find(
                        (m: any) => m.id === debt.to
                      );
                      const toUpiId = recipientMember?.upiId || '';
                      router.push({
                        pathname: '/(settlement)/add',
                        params: {
                          from: debt.from,
                          fromName: debt.fromName,
                          to: debt.to,
                          toName: debt.toName,
                          amount: debt.amount.toString(),
                          toUpiId,
                          groupId,
                          currency: mockGroup.baseCurrency || 'INR',
                        },
                      });
                    }}
                  >
                    <Text style={styles.settleButtonText}>Settle Up</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}

          {/* Group Analytics Section */}
          {mockGroup.expenses && mockGroup.expenses.length > 0 && (
            <View style={{ marginTop: 24, marginBottom: 12 }}>
              <Text style={styles.sectionTitle}>Group Analytics 📈</Text>

              {/* Category Breakdown Card */}
              <View style={styles.analyticsCard}>
                <Text style={styles.analyticsCardTitle}>Spending by Category</Text>
                {categoryAnalytics.map((item: any) => {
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
                    <View key={item.category} style={styles.analyticsRow}>
                      <View style={styles.analyticsLabelRow}>
                        <Text style={styles.analyticsLabel}>{label}</Text>
                        <Text style={styles.analyticsValue}>
                          {formatDisplayMinor(item.amount, mockGroup.baseCurrency)} ({item.percentage.toFixed(0)}%)
                        </Text>
                      </View>
                      <View style={styles.progressBarBackground}>
                        <View
                          style={[
                            styles.progressBarFill,
                            { width: `${item.percentage}%`, backgroundColor: theme.accent },
                          ]}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>

              {/* Contributor Breakdown Card */}
              <View style={[styles.analyticsCard, { marginTop: 12 }]}>
                <Text style={styles.analyticsCardTitle}>Paid Contributions</Text>
                {contributorAnalytics.map((item: any) => (
                  <View key={item.name} style={styles.analyticsRow}>
                    <View style={styles.analyticsLabelRow}>
                      <Text style={styles.analyticsLabel}>{item.name}</Text>
                      <Text style={styles.analyticsValue}>
                        {formatDisplayMinor(item.amount, mockGroup.baseCurrency)} ({item.percentage.toFixed(0)}%)
                      </Text>
                    </View>
                    <View style={styles.progressBarBackground}>
                      <View
                        style={[
                          styles.progressBarFill,
                          { width: `${item.percentage}%`, backgroundColor: theme.primary },
                        ]}
                      />
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}
        </ScrollView>
;
}
