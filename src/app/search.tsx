import React, { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '../services/api';
import { THEME } from '../ui/theme';

type SearchType = 'all' | 'groups' | 'expenses' | 'settlements';

export default function GlobalSearchScreen() {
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
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹</Text></TouchableOpacity>
        <Text style={styles.title}>Search everything</Text>
      </View>
      <View style={styles.searchRow}>
        <TextInput
          autoFocus
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder="Expense, group, amount, category…"
          placeholderTextColor={THEME.textMuted}
          returnKeyType="search"
        />
        {isFetching && <ActivityIndicator color={THEME.accent} size="small" />}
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 48, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: THEME.card },
  back: { width: 36, height: 36, justifyContent: 'center' },
  backText: { color: THEME.text, fontSize: 36, lineHeight: 36 },
  title: { color: THEME.text, fontSize: 20, fontWeight: '900' },
  searchRow: { flexDirection: 'row', alignItems: 'center', margin: 14, paddingHorizontal: 13, borderRadius: 11, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card },
  input: { flex: 1, minHeight: 48, color: THEME.text, fontSize: 14 },
  filters: { flexDirection: 'row', paddingHorizontal: 14, gap: 7, paddingBottom: 10 },
  chip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 15, borderWidth: 1, borderColor: THEME.border },
  chipActive: { borderColor: THEME.primary, backgroundColor: THEME.primary },
  chipText: { color: THEME.textMuted, fontSize: 11, fontWeight: '700' },
  chipTextActive: { color: '#FFFFFF' },
  list: { paddingHorizontal: 14, paddingBottom: 30 },
  result: { flexDirection: 'row', alignItems: 'center', padding: 12, marginBottom: 8, borderRadius: 11, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card },
  typeIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginRight: 10, backgroundColor: 'rgba(99,102,241,0.12)' },
  typeIconText: { color: THEME.primary, fontWeight: '900' },
  resultTitle: { color: THEME.text, fontSize: 13, fontWeight: '800' },
  resultSubtitle: { color: THEME.textMuted, fontSize: 11, marginTop: 3 },
  date: { color: THEME.textMuted, fontSize: 10, marginLeft: 8 },
  empty: { alignItems: 'center', padding: 50 },
  emptyTitle: { color: THEME.text, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  emptyText: { color: THEME.textMuted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 6 },
});
