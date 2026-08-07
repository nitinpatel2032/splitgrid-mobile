import React, { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '../../../services/api';

import { createStyles } from './search.styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { ScreenHeader } from '../../../ui/ScreenHeader';

type SearchType = 'all' | 'groups' | 'expenses' | 'settlements';

export default function GlobalSearchScreen() {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [type, setType] = useState<SearchType>('all');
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
    if (item.type === 'expense') router.push(`/(expense)/${item.id}`);
    else if (item.groupId) router.push(`/(group)/${item.groupId}`);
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
        data={data}
        keyExtractor={(item: any) => `${item.type}-${item.id}`}
        contentContainerStyle={styles.list}
        renderItem={({ item }: any) => (
          <TouchableOpacity style={styles.result} onPress={() => openResult(item)}>
            <View style={styles.typeIcon}><Text style={styles.typeIconText}>{item.type === 'group' ? 'G' : item.type === 'expense' ? '₹' : '✓'}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.resultTitle}>{item.title}</Text>
              <Text style={styles.resultSubtitle}>{item.subtitle}</Text>
            </View>
            <Text style={styles.date}>{new Date(item.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</Text>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{trimmed.length < 2 ? 'Search across SplitGrid' : isFetching ? 'Searching…' : 'No matches'}</Text>
            <Text style={styles.emptyText}>{trimmed.length < 2 ? 'Enter at least two characters. Amount searches are supported too.' : 'Try a different word or result type.'}</Text>
          </View>
        }
      />
    </View>
  );
}
