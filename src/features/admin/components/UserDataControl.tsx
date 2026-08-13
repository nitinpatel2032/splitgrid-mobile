import React, { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../../../services/api';
import { useAppTheme } from '../../../ui/theme';

type Impact = {
  ownedGroups: number; sharedGroups: number; ownedProjects: number; sharedProjects: number;
  createdExpenses: number; sharedSettlements: number; messages: number; activeSessions: number; receipts: number;
};

export function UserDataControl({ user, onDeleted }: { user: { _id: string; name: string; email: string; platformRole?: string }; onDeleted: () => void }) {
  const { theme } = useAppTheme();
  const styles = createStyles(theme);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [phrase, setPhrase] = useState('');
  const impact = useQuery<{ impact: Impact }>({
    queryKey: ['admin-user-deletion-impact', user._id],
    queryFn: async () => (await api.get(`/admin/users/${user._id}/deletion-impact`)).data.data,
    enabled: open,
    retry: 1,
  });
  const deletion = useMutation({
    mutationFn: async () => (await api.delete(`/admin/users/${user._id}/permanent`, { data: { confirmationEmail: email.trim(), confirmationPhrase: phrase.trim() } })).data.data,
    onSuccess: () => { setOpen(false); setEmail(''); setPhrase(''); onDeleted(); },
    onError: (error: any) => Alert.alert('Deletion failed', error.response?.data?.error || 'The user could not be deleted.'),
  });
  const confirmed = email.trim() === user.email && phrase.trim() === 'DELETE USER';

  return <>
    <TouchableOpacity style={styles.openButton} onPress={() => setOpen(true)}><Text style={styles.openText}>Data controls</Text></TouchableOpacity>
    <Modal visible={open} transparent animationType="slide" onRequestClose={() => !deletion.isPending && setOpen(false)}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <Text style={styles.title}>Permanent user deletion</Text>
            <Text style={styles.subtitle}>{user.name} · {user.email}</Text>
            {impact.isLoading ? <ActivityIndicator color={theme.primary} style={styles.loader} /> : impact.isError ? <Text style={styles.error}>Could not calculate deletion impact. Close and try again.</Text> : impact.data ? <>
              <Text style={styles.section}>Deletion impact</Text>
              <View style={styles.grid}>{Object.entries({
                'Owned groups': impact.data.impact.ownedGroups, 'Shared groups': impact.data.impact.sharedGroups,
                'Owned projects': impact.data.impact.ownedProjects, 'Shared projects': impact.data.impact.sharedProjects,
                'Created expenses': impact.data.impact.createdExpenses, 'Settlements': impact.data.impact.sharedSettlements,
                'Messages': impact.data.impact.messages, 'Active sessions': impact.data.impact.activeSessions, 'Receipts': impact.data.impact.receipts,
              }).map(([label, value]) => <View key={label} style={styles.metric}><Text style={styles.metricValue}>{value}</Text><Text style={styles.metricLabel}>{label}</Text></View>)}</View>
              <View style={styles.warning}><Text style={styles.warningTitle}>This cannot be undone</Text><Text style={styles.warningText}>Owned groups, owned projects, messages, sessions, receipts and private account data will be removed. Shared financial entries remain only as “Deleted user” so other members’ balances and ledgers stay correct.</Text></View>
              <Text style={styles.label}>Type exactly (case-sensitive): {user.email}</Text>
              <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder={user.email} placeholderTextColor={theme.textMuted} autoCapitalize="none" editable={!deletion.isPending} />
              <Text style={styles.label}>Type exactly (case-sensitive): DELETE USER</Text>
              <TextInput style={styles.input} value={phrase} onChangeText={setPhrase} placeholder="DELETE USER" placeholderTextColor={theme.textMuted} autoCapitalize="characters" editable={!deletion.isPending} />
            </> : null}
          </ScrollView>
          <View style={styles.actions}><TouchableOpacity style={styles.cancel} disabled={deletion.isPending} onPress={() => setOpen(false)}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity><TouchableOpacity style={[styles.delete, (!confirmed || deletion.isPending || !impact.data) && styles.disabled]} disabled={!confirmed || deletion.isPending || !impact.data} onPress={() => deletion.mutate()}>{deletion.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.deleteText}>Delete permanently</Text>}</TouchableOpacity></View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  </>;
}

const createStyles = (t: any) => StyleSheet.create({
  openButton:{borderWidth:1,borderColor:t.danger,borderRadius:9,paddingHorizontal:12,paddingVertical:9,alignSelf:'flex-start',marginTop:10},openText:{color:t.danger,fontWeight:'900',fontSize:12},
  backdrop:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(0,0,0,.68)'},sheet:{maxHeight:'90%',backgroundColor:t.card,borderTopLeftRadius:22,borderTopRightRadius:22,borderWidth:1,borderColor:t.border},content:{padding:18,paddingBottom:10},title:{color:t.danger,fontSize:21,fontWeight:'900'},subtitle:{color:t.textMuted,fontSize:12,marginTop:4},loader:{marginVertical:28},error:{color:t.danger,marginVertical:20},section:{color:t.text,fontSize:15,fontWeight:'900',marginTop:18,marginBottom:9},grid:{flexDirection:'row',flexWrap:'wrap',gap:8},metric:{width:'31%',minWidth:92,padding:10,borderRadius:10,backgroundColor:t.background,borderWidth:1,borderColor:t.border},metricValue:{color:t.text,fontSize:18,fontWeight:'900'},metricLabel:{color:t.textMuted,fontSize:9,marginTop:2},warning:{padding:12,borderRadius:11,marginVertical:16,backgroundColor:'rgba(239,68,68,.09)',borderWidth:1,borderColor:'rgba(239,68,68,.35)'},warningTitle:{color:t.danger,fontWeight:'900'},warningText:{color:t.textMuted,fontSize:11,lineHeight:17,marginTop:4},label:{color:t.text,fontSize:11,fontWeight:'800',marginBottom:5},input:{color:t.text,backgroundColor:t.background,borderWidth:1,borderColor:t.border,borderRadius:10,padding:11,marginBottom:12},actions:{flexDirection:'row',gap:10,padding:14,borderTopWidth:1,borderTopColor:t.border},cancel:{flex:1,minHeight:46,alignItems:'center',justifyContent:'center',borderRadius:10,borderWidth:1,borderColor:t.border},cancelText:{color:t.text,fontWeight:'800'},delete:{flex:1.4,minHeight:46,alignItems:'center',justifyContent:'center',borderRadius:10,backgroundColor:t.danger},deleteText:{color:'#fff',fontWeight:'900'},disabled:{opacity:.4},
});
