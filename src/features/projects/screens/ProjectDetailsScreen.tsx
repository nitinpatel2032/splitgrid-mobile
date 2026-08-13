import React, { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';
import {
  ProjectQuickActions,
  ProjectSpendingAnalysis,
  ProjectSummaryGrid,
  ProjectTransactionRow,
  EmptyAnalysis,
} from '../components/ProjectDashboard';
import { useProjectDetails } from '../hooks/useProjects';
import { createStyles } from './details.styles';
import { FirstUseHint } from '../../../ui/FirstUseHint';
import { projectStatusLabel } from '../projectStatus';

export default function ProjectDetailsScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { data, isLoading, isError, isRefetching, refetch } = useProjectDetails(id);
  const [analysisOpen, setAnalysisOpen] = useState(false);

  if (isLoading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={theme.primary} /><Text style={styles.loadingText}>Loading project...</Text></View>;
  }
  if (isError || !data) {
    return <View style={styles.center}><Text style={styles.sectionTitle}>Could not load project</Text><TouchableOpacity style={styles.retry} onPress={() => refetch()}><Text style={styles.retryText}>Try again</Text></TouchableOpacity></View>;
  }

  const canWrite = data.currentUserRole !== 'viewer';
  const canManage = data.currentUserRole === 'owner' || data.currentUserRole === 'manager';
  const openEntry = (type: 'received' | 'expense') => router.push({
    pathname: '/(project)/transaction',
    params: { projectId: id, type, currency: data.currency, projectName: data.name },
  });
  const openLedger = () => router.push({
    pathname: '/(project)/transactions',
    params: { id, currency: data.currency, role: data.currentUserRole, name: data.name },
  });

  return <ScrollView style={styles.container} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.primary} />}>
    <View style={styles.hero}>
      <Text style={styles.eyebrow}>{projectStatusLabel(data.status)} project</Text>
      <Text style={styles.title}>{data.name}</Text>
      <ProjectSummaryGrid currency={data.currency} summary={data.summary} styles={styles} />
    </View>

    <FirstUseHint id="project-ledger" title="Keep the ledger current" text="Use Receive for client payments and Spending for member payments or other project costs. Totals update automatically." />

    <ProjectQuickActions
      canWrite={canWrite}
      canManage={canManage}
      styles={styles}
      iconColor={theme.primary}
      onReceive={() => openEntry('received')}
      onSpend={() => openEntry('expense')}
      onLedger={openLedger}
      onManage={() => router.push({ pathname: '/(project)/manage', params: { id } })}
    />

    <TouchableOpacity style={styles.analysisToggle} onPress={() => setAnalysisOpen((value) => !value)}>
      <View><Text style={styles.analysisToggleTitle}>Spending analysis</Text><Text style={styles.analysisToggleText}>Categories, members and payees</Text></View>
      <Text style={styles.analysisToggleAction}>{analysisOpen ? 'Hide' : 'View'}</Text>
    </TouchableOpacity>
    {analysisOpen ? <ProjectSpendingAnalysis currency={data.currency} summary={data.summary} styles={styles} warningColor={theme.warning} /> : null}

    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Latest activity</Text>
        <TouchableOpacity onPress={openLedger}><Text style={styles.sectionLinkText}>See all</Text></TouchableOpacity>
      </View>
      <View style={styles.card}>
        {data.recentTransactions.length ? data.recentTransactions.map((item) => <ProjectTransactionRow key={item._id} item={item} currency={data.currency} styles={styles} successColor={theme.success} warningColor={theme.warning} />) : <EmptyAnalysis styles={styles} title="Nothing recorded yet" text="Record an amount received or an expense to start the ledger." />}
      </View>
    </View>
  </ScrollView>;
}
