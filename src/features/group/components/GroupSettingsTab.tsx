import React from 'react';
import { ActivityIndicator, Alert, ScrollView, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { createStyles } from '../screens/[id].styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

export function GroupSettingsTab({ model }: { model: any }) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { resolvedSimplifyDebts, handleToggleSimplifyDebts, updateSettingsMutation, isAdmin, handleExportCSV, handleExportPDF, router, groupId, mockGroup, groupCurrencySymbol, budgetValue, setBudgetValue, handleSaveBudget, recurringExpenses, updateRecurringMutation, deleteRecurringMutation, openMemberProfile, handleMemberLongPress, isOwner, currentUser, updateMemberRoleMutation, handleChangeRole, removeMemberMutation, pendingInvitations, cancelInvitationMutation, refetchPending, newMemberEmail, setNewMemberEmail, handleAddMember, addMemberMutation, invitationMessage, setInvitationMessage, setGroupClosedMutation, handleLeaveGroup, leaveGroupMutation, handleDeleteGroup, deleteGroupMutation, setPermanentDeleteConfirmation, setPermanentDeleteOpen } = model;
  return (
    <ScrollView contentContainerStyle={styles.listContent}>

      {/* Simplify Debts Toggle */}
      <View style={styles.settingsCard}>
        <View style={styles.settingsRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>Simplify Debts</Text>
          </View>
          <Switch
            accessibilityLabel="Simplify group debts"
            value={resolvedSimplifyDebts}
            onValueChange={handleToggleSimplifyDebts}
            thumbColor={resolvedSimplifyDebts ? theme.accent : theme.textMuted}
            trackColor={{ false: theme.border, true: theme.primaryBorder }}
            disabled={updateSettingsMutation.isPending || !isAdmin}
          />
        </View>
      </View>

      {/* Export Group Ledger */}
      <View style={[styles.settingsCard, { marginTop: 8 }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Export group ledger as CSV" style={styles.exportRow} onPress={handleExportCSV}>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>Export Group Ledger</Text>
            <Text style={styles.settingsSubtitle}>
            </Text>
          </View>
          <Text style={{ fontSize: 20, color: theme.accent, marginLeft: 12 }}>📥</Text>
        </TouchableOpacity>
      </View>

      {/* Export PDF Balance Sheet */}
      <View style={[styles.settingsCard, { marginTop: 8 }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Export group balance sheet as PDF" style={styles.exportRow} onPress={handleExportPDF}>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>Export PDF Balance Sheet</Text>
            <Text style={styles.settingsSubtitle}>
            </Text>
          </View>
          <Text style={{ fontSize: 20, color: theme.accent, marginLeft: 12 }}>📄</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.settingsCard, { marginTop: 8 }]}>
        <TouchableOpacity style={styles.exportRow} onPress={() => router.push({ pathname: '/(group)/report', params: { groupId, groupName: mockGroup.name } })}>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>Monthly Reports</Text>
          </View>
          <Text style={{ color: theme.primary, fontSize: 20 }}>›</Text>
        </TouchableOpacity>
      </View>

      {/* Monthly Budget Setting */}
      <View style={[styles.settingsCard, { marginTop: 12 }]}>
        <View style={styles.settingsRow}>
          <View style={{ flex: 1, marginRight: 16 }}>
            <Text style={styles.settingsTitle}>Monthly Budget</Text>
            <Text style={styles.settingsSubtitle}>
              Set a monthly spending limit ({groupCurrencySymbol}).
            </Text>
            {!isAdmin && (
              <Text style={{ color: theme.warning, fontSize: 10, marginTop: 4 }}>
                * Only group admins can edit the budget.
              </Text>
            )}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TextInput
              style={[styles.budgetSettingsInput, !isAdmin && { opacity: 0.6, backgroundColor: theme.background }]}
              placeholder="None"
              placeholderTextColor={theme.textMuted}
              keyboardType="numeric"
              value={budgetValue}
              onChangeText={setBudgetValue}
              returnKeyType="done"
              editable={isAdmin}
            />
            {isAdmin && (
              <TouchableOpacity
                style={styles.budgetSaveBtn}
                onPress={handleSaveBudget}
                disabled={updateSettingsMutation.isPending}
              >
                {updateSettingsMutation.isPending ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.budgetSaveBtnText}>Save</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      <View style={[styles.settingsCard, { marginTop: 12 }]}>
        <Text style={styles.settingsTitle}>Default Split</Text>
        <Text style={styles.settingsSubtitle}>
          Preselect how new expenses are divided. You can still adjust an individual expense.
        </Text>
        <View style={styles.defaultSplitActions}>
          {(['equal', 'percentage', 'shares'] as const).map((method) => {
            const active = mockGroup.defaultSplit?.method === method;
            return (
              <TouchableOpacity
                key={method}
                style={[styles.defaultSplitButton, active && styles.defaultSplitButtonActive]}
                disabled={!isAdmin || updateSettingsMutation.isPending || !mockGroup.members?.length}
                onPress={() => {
                  const count = mockGroup.members.length;
                  let assigned = 0;
                  const participants = mockGroup.members.map((member: any, index: number) => {
                    if (method === 'equal') return { userId: member.id };
                    if (method === 'shares') return { userId: member.id, value: 1 };
                    const value = index === count - 1 ? Number((100 - assigned).toFixed(4)) : Number((100 / count).toFixed(4));
                    assigned += value;
                    return { userId: member.id, value };
                  });
                  updateSettingsMutation.mutate({ defaultSplit: { method, participants } });
                }}
              >
                <Text style={[styles.defaultSplitButtonText, active && styles.defaultSplitButtonTextActive]}>
                  {method === 'equal' ? 'Equal' : method === 'percentage' ? 'Equal %' : '1 share each'}
                </Text>
              </TouchableOpacity>
            );
          })}
          {mockGroup.defaultSplit && isAdmin && (
            <TouchableOpacity style={styles.defaultSplitClear} onPress={() => updateSettingsMutation.mutate({ defaultSplit: null })}>
              <Text style={styles.defaultSplitClearText}>Clear</Text>
            </TouchableOpacity>
          )}
        </View>
        {!isAdmin && <Text style={styles.permissionHint}>Only the owner or an admin can change this setting.</Text>}
      </View>

      {recurringExpenses.filter((item: any) => String(item.groupId?._id || item.groupId) === groupId).length > 0 && (
        <View style={[styles.settingsCard, { marginTop: 12 }]}>
          <Text style={styles.settingsTitle}>Recurring Expenses</Text>
          <Text style={styles.settingsSubtitle}>Pause or cancel future automatic entries.</Text>
          {recurringExpenses
            .filter((item: any) => String(item.groupId?._id || item.groupId) === groupId)
            .map((item: any) => (
              <View key={item._id} style={styles.recurringRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.memberName}>{item.description}</Text>
                  <Text style={styles.memberEmail}>
                    {item.frequency} • next {new Date(item.nextRunAt).toLocaleDateString('en-IN')}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.roleButton}
                  onPress={() => updateRecurringMutation.mutate({ id: item._id, isPaused: !item.isPaused })}
                >
                  <Text style={styles.roleButtonText}>{item.isPaused ? 'Resume' : 'Pause'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.removeMemberButton}
                  onPress={() => Alert.alert(
                    'Cancel future expenses?',
                    'Past expenses will remain unchanged.',
                    [
                      { text: 'Keep', style: 'cancel' },
                      { text: 'Cancel future', style: 'destructive', onPress: () => deleteRecurringMutation.mutate(item._id) },
                    ],
                  )}
                >
                  <Text style={styles.removeMemberButtonText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            ))}
        </View>
      )}

      {/* Members Section */}
      <Text style={styles.sectionTitle}>Members ({mockGroup.members?.length || 0})</Text>
      <View style={styles.membersListContainer}>
        {mockGroup.members?.map((m: any) => (
          <View key={m.id || m.email} style={styles.memberItem}>
            <TouchableOpacity
              style={styles.memberProfileTarget}
              onPress={() => openMemberProfile(m)}
              onLongPress={() => handleMemberLongPress(m)}
              delayLongPress={350}
            >
              <View style={styles.memberAvatar}>
                <Text style={styles.memberAvatarText}>
                  {(m.name || m.email || 'U').substring(0, 2).toUpperCase()}
                </Text>
              </View>
              <View style={styles.memberInfo}>
                <Text style={styles.memberName}>{m.name || 'Pending Invitation'}</Text>
                <Text style={styles.memberEmail}>{m.email}</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.adminBadge}
              disabled={!isOwner || m.id === currentUser?.id || m.role === 'owner' || updateMemberRoleMutation.isPending}
              onPress={() => handleChangeRole(m)}
            >
              <Text style={styles.adminBadgeText}>
                {m.role === 'viewer' ? 'View only' : m.role === 'owner' ? 'Owner' : m.role === 'admin' ? 'Admin' : 'Member'}{isOwner && m.id !== currentUser?.id && m.role !== 'owner' ? ' ›' : ''}
              </Text>
            </TouchableOpacity>
            {isOwner && m.id !== currentUser?.id && (
              <TouchableOpacity
                style={styles.removeMemberButton}
                disabled={removeMemberMutation.isPending}
                onPress={() => Alert.alert(
                  'Remove member?',
                  `${m.name} can only be removed if their group balance is zero.`,
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Remove',
                      style: 'destructive',
                      onPress: () => removeMemberMutation.mutate(m.id, {
                        onError: (error: any) => Alert.alert('Cannot remove member', error.response?.data?.error || error.message),
                      }),
                    },
                  ],
                )}
              >
                <Text style={styles.removeMemberButtonText}>Remove</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
      </View>

      {/* Pending Invitations */}
      {pendingInvitations && pendingInvitations.length > 0 && (
        <View style={styles.pendingCard}>
          <Text style={styles.pendingCardTitle}>Pending Invitations ({pendingInvitations.length})</Text>
          {pendingInvitations.map((inv: any) => (
            <View key={inv.invitationId} style={styles.pendingRow}>
              <View style={styles.memberAvatar}>
                <Text style={styles.memberAvatarText}>
                  {(inv.user.name || inv.user.email).substring(0, 2).toUpperCase()}
                </Text>
              </View>
              <View style={styles.memberInfo}>
                <Text style={styles.memberName}>
                  {inv.user.name}
                  <Text style={styles.invitationType}> · {inv.type === 'email' ? 'Not registered' : 'Registered'}</Text>
                </Text>
                <Text style={styles.memberEmail}>{inv.user.email}</Text>
                {inv.message ? <Text style={styles.invitationMessagePreview}>“{inv.message}”</Text> : null}
              </View>
              {isAdmin && (
                <TouchableOpacity
                  style={styles.cancelInviteBtn}
                  disabled={cancelInvitationMutation.isPending}
                  onPress={() => {
                    Alert.alert(
                      'Cancel Invitation',
                      `Cancel the invite sent to ${inv.user.name || inv.user.email}?`,
                      [
                        { text: 'No', style: 'cancel' },
                        {
                          text: 'Cancel Invite',
                          style: 'destructive',
                          onPress: () =>
                            cancelInvitationMutation.mutate(inv.invitationId, {
                              onSuccess: () => refetchPending(),
                              onError: (err: any) =>
                                Alert.alert('Error', err.response?.data?.error || 'Failed to cancel invite'),
                            }),
                        },
                      ]
                    );
                  }}
                >
                  <Text style={styles.cancelInviteBtnText}>✕ Cancel</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
        </View>
      )}

      {/* Invite Member Card */}
      <View style={styles.addMemberCard}>
        <Text style={styles.addMemberTitle}>Invite Member</Text>
        <View style={styles.addMemberInputRow}>
          <TextInput
            style={styles.addMemberInput}
            placeholder="Friend's email address..."
            placeholderTextColor={theme.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            value={newMemberEmail}
            onChangeText={setNewMemberEmail}
          />
          <TouchableOpacity
            style={styles.addMemberBtn}
            onPress={handleAddMember}
            disabled={addMemberMutation.isPending}
          >
            {addMemberMutation.isPending ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text style={styles.addMemberBtnText}>Send</Text>
            )}
          </TouchableOpacity>
        </View>
        <TextInput
          style={[styles.addMemberInput, styles.invitationMessageInput]}
          placeholder="Add a personal message (optional)"
          placeholderTextColor={theme.textMuted}
          multiline
          maxLength={500}
          value={invitationMessage}
          onChangeText={setInvitationMessage}
        />
        <Text style={styles.invitationMessageCount}>{invitationMessage.length}/500</Text>
      </View>

      {isAdmin && (
        <View style={[styles.settingsCard, { marginTop: 12 }]}>
          <View style={styles.settingsRow}>
            <View style={{ flex: 1, marginRight: 14 }}>
              <Text style={styles.settingsTitle}>{mockGroup.isClosed ? 'Group Closed' : 'Close Group'}</Text>
              <Text style={styles.settingsSubtitle}>
                {mockGroup.isClosed
                  ? 'This ledger is read-only. Reopen it to add expenses or settlements.'
                  : 'Freeze this completed group without deleting its history.'}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.closeGroupButton, mockGroup.isClosed && styles.reopenGroupButton]}
              disabled={setGroupClosedMutation.isPending}
              onPress={() => Alert.alert(
                mockGroup.isClosed ? 'Reopen group?' : 'Close group?',
                mockGroup.isClosed
                  ? 'Members will be able to add and change financial records again.'
                  : 'Expenses, settlements and templates will become read-only until reopened.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: mockGroup.isClosed ? 'Reopen' : 'Close group',
                    onPress: () => setGroupClosedMutation.mutate(!mockGroup.isClosed, {
                      onError: (error: any) => Alert.alert('Unable to update group', error.response?.data?.error || error.message),
                    }),
                  },
                ],
              )}
            >
              {setGroupClosedMutation.isPending
                ? <ActivityIndicator color="#FFFFFF" size="small" />
                : <Text style={styles.closeGroupButtonText}>{mockGroup.isClosed ? 'Reopen' : 'Close'}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Danger Zone */}
      <View style={styles.dangerZoneCard}>
        <Text style={styles.dangerZoneTitle}>Danger Zone</Text>

        {/* Leave Group Row */}
        <View style={styles.dangerRow}>
          <View style={styles.dangerTextContainer}>
            <Text style={styles.dangerRowTitle}>Leave Group</Text>
            <Text style={styles.dangerRowSubtitle}>Lose access to all group data and expenses.</Text>
          </View>
          <TouchableOpacity
            style={styles.dangerActionOutlineBtn}
            onPress={handleLeaveGroup}
            disabled={leaveGroupMutation.isPending}
          >
            {leaveGroupMutation.isPending ? (
              <ActivityIndicator color={theme.warning} size="small" />
            ) : (
              <Text style={styles.dangerActionOutlineBtnTextWarning}>Leave</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Divider line if Admin */}
        {isOwner && <View style={styles.dangerDivider} />}

        {/* Delete Group Row */}
        {isOwner && (
          <View style={styles.dangerRow}>
            <View style={styles.dangerTextContainer}>
              <Text style={styles.dangerRowTitle}>Delete Group</Text>
            <Text style={styles.dangerRowSubtitle}>Hide this group now and restore it later from Activity.</Text>
            </View>
            <TouchableOpacity
              style={[styles.dangerActionOutlineBtn, styles.dangerActionOutlineBtnRed]}
              onPress={handleDeleteGroup}
              disabled={deleteGroupMutation.isPending}
            >
              {deleteGroupMutation.isPending ? (
                <ActivityIndicator color={theme.danger} size="small" />
              ) : (
                <Text style={styles.dangerActionOutlineBtnTextDanger}>Delete</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
        {isOwner && <View style={styles.dangerDivider} />}
        {isOwner && (
          <View style={styles.dangerRow}>
            <View style={styles.dangerTextContainer}>
              <Text style={styles.dangerRowTitle}>Delete Permanently</Text>
              <Text style={styles.dangerRowSubtitle}>Erase the group, expenses, settlements, comments, invitations and activity forever.</Text>
            </View>
            <TouchableOpacity
              style={[styles.dangerActionOutlineBtn, styles.permanentDeleteButton]}
              onPress={() => {
                setPermanentDeleteConfirmation('');
                setPermanentDeleteOpen(true);
              }}
            >
              <Text style={styles.dangerActionOutlineBtnTextDanger}>Erase</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </ScrollView>
  );
}
