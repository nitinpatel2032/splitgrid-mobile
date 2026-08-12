import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { PageHeader } from '../../../ui/PageHeader';
import { currencySymbol } from '../../../utils/currency';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import { useProjects } from '../hooks/useProjects';
import type { Project } from '../types';
import { projectStatusLabel, simpleProjectStatus, type SimpleProjectStatus } from '../projectStatus';
import { createStyles } from './projects.styles';

const money = (minor: number, currency: string) => `${currencySymbol(currency)}${(minor / 100).toFixed(2)}`;

export default function ProjectsScreen() {
  const router = useRouter();
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { data = [], isLoading, isError, isRefetching, refetch } = useProjects();
  const create = () => router.push('/(project)/create');
  const [statusFilter, setStatusFilter] = useState<'all' | SimpleProjectStatus>('all');
  const [search, setSearch] = useState('');
  const filteredProjects = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return data.filter((project) => (statusFilter === 'all' || simpleProjectStatus(project.status) === statusFilter)
      && (!query || project.name.toLocaleLowerCase().includes(query)));
  }, [data, statusFilter, search]);

  const renderItem = ({ item }: { item: Project }) => {
    const hasBudget = item.summary.budget > 0;
    const utilization = Math.max(0, Math.min(item.summary.utilizationPercent, 100));
    return (
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Open ${item.name}`} activeOpacity={0.78} style={styles.card} onPress={() => router.push(`/(project)/${item._id}`)}>
        <View style={styles.cardHeader}>
          <View style={styles.cardCopy}>
            <Text style={styles.name} numberOfLines={2}>{item.name}</Text>
          </View>
          <View style={styles.status}><Text style={styles.statusText}>{projectStatusLabel(item.status)}</Text></View>
        </View>
        <View style={styles.budgetRow}>
          <View style={styles.metric}><Text style={styles.metricLabel}>Received</Text><Text style={styles.metricValue}>{money(item.summary.received, item.currency)}</Text></View>
          <View style={styles.metric}><Text style={styles.metricLabel}>Spent</Text><Text style={[styles.metricValue, styles.spentValue]}>{money(item.summary.spent, item.currency)}</Text></View>
          <View style={styles.metric}><Text style={styles.metricLabel}>Balance</Text><Text style={[styles.metricValue, styles.remainingValue]}>{money(item.summary.cashRemaining, item.currency)}</Text></View>
        </View>
        {hasBudget ? <><View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${utilization}%` }]} /></View><View style={styles.progressMeta}><Text style={styles.progressText}>Budget used</Text><Text style={styles.progressText}>{item.summary.utilizationPercent.toFixed(1)}%</Text></View></> : null}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <PageHeader title="SplitGrid" />
      {isLoading ? <View style={styles.center}><ActivityIndicator size="large" color={theme.primary} /><Text style={styles.loadingText}>Loading projects...</Text></View>
        : isError ? <View style={styles.center}><Text style={styles.errorTitle}>Could not load projects</Text><Text style={styles.errorText}>Check your connection and try again.</Text><TouchableOpacity style={styles.retry} onPress={() => refetch()}><Text style={styles.retryText}>Try again</Text></TouchableOpacity></View>
          : <FlatList data={filteredProjects} keyExtractor={(item) => item._id} renderItem={renderItem} contentContainerStyle={styles.list} ListHeaderComponent={<><View style={styles.sectionHeader}><View><Text style={styles.sectionTitle}>Projects</Text><Text style={styles.sectionSubtitle}>Track project money and team spending</Text></View><TouchableOpacity onPress={create}><Text style={styles.createLink}>+ New Project</Text></TouchableOpacity></View><View style={styles.filterPanel}><View style={styles.searchBox}><Ionicons name="search" size={17} color={theme.textMuted} /><TextInput style={styles.searchInput} value={search} onChangeText={setSearch} placeholder="Search projects" placeholderTextColor={theme.textMuted} /></View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>{(['all', 'active', 'completed'] as const).map((status) => <TouchableOpacity key={status} style={[styles.filterChip, statusFilter === status && styles.filterChipActive]} onPress={() => setStatusFilter(status)}><Text style={[styles.filterChipText, statusFilter === status && styles.filterChipTextActive]}>{status === 'all' ? 'All' : status === 'active' ? 'Active' : 'Completed'}</Text></TouchableOpacity>)}</ScrollView></View></>}refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.primary} />} ListEmptyComponent={<View style={styles.empty}><View style={styles.emptyIcon}><Ionicons name="briefcase-outline" size={28} color={theme.primary} /></View><Text style={styles.emptyTitle}>No projects yet</Text><Text style={styles.emptyText}>Create a project to track its budget, payments received, spending, people, and purpose.</Text><TouchableOpacity style={styles.emptyButton} onPress={create}><Text style={styles.emptyButtonText}>Create first project</Text></TouchableOpacity></View>} />}
    </View>
  );
}
