import React from 'react';
import { ActivityIndicator, FlatList, Text, TextInput, TouchableOpacity, View } from 'react-native';
import type { ListRenderItem } from 'react-native';
import { useRouter } from 'expo-router';

import { createStyles } from '../screens/[id].styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

interface GroupExpenseListItem { id: string }
interface GroupExpensesTabModel {
  expenseSearch: string;
  setExpenseSearch: (value: string) => void;
  filteredExpenses: GroupExpenseListItem[];
  renderExpenseItem: ListRenderItem<GroupExpenseListItem>;
  loadMoreExpenses: () => Promise<void>;
  loadingMoreExpenses: boolean;
  group?: { _id?: string; id?: string; isClosed?: boolean; expensesNextCursor?: string | null } | null;
}

export function GroupExpensesTab({ model }: { model: GroupExpensesTabModel }) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { expenseSearch, setExpenseSearch, filteredExpenses, renderExpenseItem, loadMoreExpenses, loadingMoreExpenses, group } = model;
  return         <View style={{ flex: 1 }}>
          {/* Search bar */}
          <View style={styles.searchBar}>
            <Text style={styles.searchIcon}>🔍</Text>
            <TextInput
              style={styles.searchInput}
              placeholder="Search expenses or payer..."
              placeholderTextColor={theme.textMuted}
              value={expenseSearch}
              onChangeText={setExpenseSearch}
            />
            {expenseSearch.length > 0 && (
              <TouchableOpacity onPress={() => setExpenseSearch('')}>
                <Text style={{ color: theme.textMuted, fontSize: 16, paddingHorizontal: 8 }}>✕</Text>
              </TouchableOpacity>
            )}
          </View>
          <FlatList
            data={filteredExpenses}
            keyExtractor={(item) => item.id}
            renderItem={renderExpenseItem}
            contentContainerStyle={styles.listContent}
            onEndReached={() => { if (!expenseSearch) void loadMoreExpenses(); }}
            onEndReachedThreshold={0.45}
            initialNumToRender={10}
            maxToRenderPerBatch={10}
            windowSize={7}
            removeClippedSubviews
            ListFooterComponent={loadingMoreExpenses ? <ActivityIndicator color={theme.accent} style={{ marginVertical: 16 }} /> : group?.expensesNextCursor && !expenseSearch ? <TouchableOpacity onPress={() => void loadMoreExpenses()}><Text style={styles.loadMoreText}>Load more expenses</Text></TouchableOpacity> : null}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Text style={styles.emptyStateText}>
                  {expenseSearch ? 'No expenses match your search.' : 'No expenses logged yet.'}
                </Text>
                {!expenseSearch && !group?.isClosed ? (
                  <TouchableOpacity style={styles.emptyAction} onPress={() => router.push({ pathname: '/(expense)/add', params: { groupId: group?._id || group?.id } })}>
                    <Text style={styles.emptyActionText}>Add first expense</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            }
          />
        </View>
;
}
