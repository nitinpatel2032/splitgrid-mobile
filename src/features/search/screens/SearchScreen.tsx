import { formatDate } from '../../../utils/dateTime';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '../../../services/api';

import { createStyles } from './search.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { ScreenHeader } from '../../../ui/ScreenHeader';
import { getRecentItems, rememberRecentItem, type RecentItem } from '../../../services/usabilityPreferences';

type SearchType = 'all' | 'groups' | 'expenses' | 'settlements';

export default function GlobalSearchScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [type, setType] = useState<SearchType>('all');
  const [recentItems, setRecentItems] = useState<RecentItem[]>([]);
  useEffect(() => { void getRecentItems().then(setRecentItems); }, []);
  const trimmed = query.trim();
  const { data = [], isFetching } = useQuery({
    queryKey: ['global-search', trimmed, type],
    queryFn: async () => {
      const { data: response } = await api.get('/search', { params: { q: trimmed, type } });
      return response.data;
    },
    enabled: trimmed.length >= 2,
  });

  const openResult = (item: any) => {
    const recent = { type: item.type, id: item.id, groupId: item.groupId, title: item.title, subtitle: item.subtitle, date: item.date };
    setRecentItems((current) => [recent, ...current.filter((entry) => !(entry.type === recent.type && entry.id === recent.id))].slice(0, 8));
    void rememberRecentItem(recent);
    if (item.type === 'expense') router.push('/(expense)/' + item.id);
    else if (item.type === 'group') router.push('/(group)/' + (item.groupId || item.id));
    else if (item.groupId) router.push('/(group)/' + item.groupId);
  };
  return (
    <View style={styles.container}>
      <ScreenHeader title="Search everything" />
      <View style={styles.searchRow}>
        <TextInput
          autoFocus
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder="Expense, group, amount, category…"
          placeholderTextColor={theme.textMuted}
          returnKeyType="search"
        />
        {isFetching && <ActivityIndicator color={theme.accent} size="small" />}
      </View>
      <View style={styles.filters}>
        {(['all', 'groups', 'expenses', 'settlements'] as const).map((value) => (
          <TouchableOpacity key={value} style={[styles.chip, type === value && styles.chipActive]} onPress={() => setType(value)}>
            <Text style={[styles.chipText, type === value && styles.chipTextActive]}>{value === 'all' ? 'All' : value[0].toUpperCase() + value.slice(1)}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <FlatList
        data={trimmed.length < 2 ? recentItems : data}
        keyExtractor={(item: any) => `${item.type}-${item.id}`}
        contentContainerStyle={styles.list}
        ListHeaderComponent={trimmed.length < 2 && recentItems.length ? <Text style={styles.recentTitle}>Recently opened</Text> : null}
        renderItem={({ item }: any) => (
          <TouchableOpacity style={styles.result} onPress={() => openResult(item)}>
            <View style={styles.typeIcon}><Text style={styles.typeIconText}>{item.type === 'group' ? 'G' : item.type === 'expense' ? '₹' : '✓'}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.resultTitle}>{item.title}</Text>
              <Text style={styles.resultSubtitle}>{item.subtitle}</Text>
            </View>
            {item.date ? <Text style={styles.date}>{formatDate(item.date)}</Text> : null}
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{trimmed.length < 2 ? 'Search across SplitGrid' : isFetching ? 'Searching…' : 'No matches'}</Text>
            <Text style={styles.emptyText}>{trimmed.length < 2 ? 'Open a search result and it will appear here for faster access.' : 'Try a different word or result type.'}</Text>
          </View>
        }
      />
    </View>
  );
}
