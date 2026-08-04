import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { socket } from '../../services/socket';
import { useAuthStore } from '../../store/authStore';
import { THEME } from '../../ui/theme';

type Message = {
  _id: string; senderId: string; receiverId: string; text: string; createdAt: string;
  editedAt?: string; deletedAt?: string; pending?: boolean;
  replyToId?: string | { _id: string; senderId: string; text: string; deletedAt?: string };
};

const sameDay = (left?: string, right?: string) => left && right && new Date(left).toDateString() === new Date(right).toDateString();
const dayLabel = (value: string) => {
  const date = new Date(value); const today = new Date(); const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
};

export default function FriendChatScreen() {
  const params = useLocalSearchParams();
  const friendId = params.id as string; const friendName = (params.name as string) || 'Friend';
  const currentUserId = useAuthStore((state) => state.user?.id);
  const queryClient = useQueryClient(); const listRef = useRef<FlatList<Message>>(null);
  const initialScrollDone = useRef(false);
  const [text, setText] = useState(''); const [replyingTo, setReplyingTo] = useState<Message | null>(null); const [editing, setEditing] = useState<Message | null>(null);
  const [olderCursor, setOlderCursor] = useState<string | null>(null); const [loadingOlder, setLoadingOlder] = useState(false);
  const queryKey = ['friend-messages', friendId];
  const { data: messages = [], isLoading, isError, refetch } = useQuery<Message[]>({
    queryKey, queryFn: async () => { const response = await api.get(`/friends/${friendId}/messages`, { params: { limit: 40 } }); queryClient.invalidateQueries({ queryKey: ['friends'] }); setOlderCursor(response.data.data.nextCursor); return response.data.data.items; }, enabled: !!friendId,
  });

  const loadOlder = async () => {
    if (!olderCursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const response = await api.get(`/friends/${friendId}/messages`, { params: { limit: 40, cursor: olderCursor } });
      const page = response.data.data as { items: Message[]; nextCursor: string | null };
      queryClient.setQueryData<Message[]>(queryKey, (current = []) => {
        const known = new Set(current.map((message) => message._id));
        return [...page.items.filter((message) => !known.has(message._id)), ...current];
      });
      setOlderCursor(page.nextCursor);
    } finally { setLoadingOlder(false); }
  };

  const sendMessage = useMutation({
    mutationFn: async ({ value, replyToId }: { value: string; replyToId?: string }) => (await api.post(`/friends/${friendId}/messages`, { text: value, replyToId })).data.data as Message,
    onMutate: async ({ value, replyToId }) => {
      await queryClient.cancelQueries({ queryKey }); const previous = queryClient.getQueryData<Message[]>(queryKey) || [];
      const tempId = `pending-${Date.now()}`; const reply = messages.find((item) => item._id === replyToId);
      queryClient.setQueryData<Message[]>(queryKey, [...previous, { _id: tempId, senderId: currentUserId!, receiverId: friendId, text: value, createdAt: new Date().toISOString(), pending: true, replyToId: reply }]);
      return { previous, tempId };
    },
    onSuccess: (message, _variables, context) => { queryClient.setQueryData<Message[]>(queryKey, (current = []) => current.map((item) => item._id === context?.tempId ? message : item)); requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true })); },
    onError: (_error, variables, context) => { queryClient.setQueryData(queryKey, context?.previous); setText(variables.value); },
  });
  const editMessage = useMutation({
    mutationFn: async ({ id, value }: { id: string; value: string }) => (await api.patch(`/friends/${friendId}/messages/${id}`, { text: value })).data.data as Message,
    onSuccess: (message) => queryClient.setQueryData<Message[]>(queryKey, (current = []) => current.map((item) => item._id === message._id ? message : item)),
  });
  const deleteMessage = useMutation({
    mutationFn: async (id: string) => (await api.delete(`/friends/${friendId}/messages/${id}`)).data.data as Message,
    onSuccess: (message) => queryClient.setQueryData<Message[]>(queryKey, (current = []) => current.map((item) => item._id === message._id ? message : item)),
  });
  const permanentlyDeleteMessage = useMutation({
    mutationFn: async (id: string) => api.delete(`/friends/${friendId}/messages/${id}`, { params: { permanent: 'true' } }),
    onSuccess: (_response, id) => queryClient.setQueryData<Message[]>(queryKey, (current = []) => current.filter((item) => item._id !== id)),
  });

  useEffect(() => {
    const add = (message: Message) => { if (message.senderId !== friendId && message.receiverId !== friendId) return; queryClient.setQueryData<Message[]>(queryKey, (current = []) => current.some((item) => item._id === message._id) ? current : [...current, message]); requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true })); };
    const update = (message: Message) => queryClient.setQueryData<Message[]>(queryKey, (current = []) => current.map((item) => item._id === message._id ? message : item));
    const remove = ({ messageId, deletedAt }: any) => queryClient.setQueryData<Message[]>(queryKey, (current = []) => current.map((item) => item._id === messageId ? { ...item, text: '', deletedAt } : item));
    const removePermanently = ({ messageId }: any) => queryClient.setQueryData<Message[]>(queryKey, (current = []) => current.filter((item) => item._id !== messageId));
    socket?.on('friend_message', add); socket?.on('friend_message_updated', update); socket?.on('friend_message_deleted', remove); socket?.on('friend_message_removed', removePermanently);
    return () => { socket?.off('friend_message', add); socket?.off('friend_message_updated', update); socket?.off('friend_message_deleted', remove); socket?.off('friend_message_removed', removePermanently); };
  }, [friendId, queryClient]);

  const submit = () => {
    const value = text.trim(); if (!value) return; setText('');
    if (editing) { const target = editing; setEditing(null); editMessage.mutate({ id: target._id, value }, { onError: () => { setEditing(target); setText(value); } }); return; }
    const replyToId = replyingTo?._id; setReplyingTo(null); sendMessage.mutate({ value, replyToId });
  };
  const actions = (message: Message) => {
    if (message.pending) return;
    const mine = message.senderId === currentUserId;
    if (message.deletedAt) {
      if (mine) Alert.alert('Permanently delete?', 'This message will be removed for both people and cannot be restored.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete permanently', style: 'destructive', onPress: () => permanentlyDeleteMessage.mutate(message._id) }]);
      return;
    }
    Alert.alert('Message actions', undefined, [
      { text: 'Reply', onPress: () => { setEditing(null); setReplyingTo(message); } },
      ...(mine ? [{ text: 'Edit', onPress: () => { setReplyingTo(null); setEditing(message); setText(message.text); } }, { text: 'Delete', style: 'destructive' as const, onPress: () => Alert.alert('Delete message?', 'It will show as deleted for both people.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => deleteMessage.mutate(message._id) }]) }] : []),
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  return <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
    <Stack.Screen options={{ title: friendName }} />
    {isLoading ? <View style={styles.center}><ActivityIndicator color={THEME.accent} size="large" /></View> : isError ? <View style={styles.center}><Text style={styles.errorTitle}>Could not load messages</Text><TouchableOpacity onPress={() => refetch()}><Text style={styles.retry}>Try again</Text></TouchableOpacity></View> :
      <FlatList ref={listRef} data={messages} keyExtractor={(item) => item._id} contentContainerStyle={[styles.messageList, !messages.length && styles.emptyList]} keyboardShouldPersistTaps="handled" maintainVisibleContentPosition={{ minIndexForVisible: 0 }} onContentSizeChange={() => { if (!initialScrollDone.current && messages.length) { initialScrollDone.current = true; listRef.current?.scrollToEnd({ animated: false }); } }} onScroll={({ nativeEvent }) => { if (nativeEvent.contentOffset.y < 50) void loadOlder(); }} scrollEventThrottle={200}
        ListHeaderComponent={loadingOlder ? <ActivityIndicator color={THEME.accent} style={{ marginVertical: 8 }} /> : olderCursor ? <TouchableOpacity onPress={() => void loadOlder()}><Text style={styles.loadOlder}>Load earlier messages</Text></TouchableOpacity> : null}
        renderItem={({ item, index }) => { const mine = item.senderId === currentUserId; const reply = typeof item.replyToId === 'object' ? item.replyToId : undefined; return <>
          {!sameDay(messages[index - 1]?.createdAt, item.createdAt) && <View style={styles.dayRow}><Text style={styles.dayText}>{dayLabel(item.createdAt)}</Text></View>}
          <TouchableOpacity activeOpacity={0.85} onLongPress={() => actions(item)} style={[styles.messageRow, mine ? styles.myRow : styles.theirRow]}>
            <View style={[styles.bubble, mine ? styles.myBubble : styles.theirBubble, item.pending && styles.pendingBubble]}>
              {reply && <View style={styles.replyQuote}><Text style={styles.replyName}>{reply.senderId === currentUserId ? 'You' : friendName}</Text><Text style={styles.replyText} numberOfLines={1}>{reply.deletedAt ? 'Message deleted' : reply.text}</Text></View>}
              <Text style={[styles.messageText, item.deletedAt && styles.deletedText]}>{item.deletedAt ? 'Message deleted' : item.text}</Text>
              <Text style={styles.timeText}>{item.editedAt ? 'edited · ' : ''}{item.pending ? 'sending · ' : ''}{new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
            </View>
          </TouchableOpacity></>; }} ListEmptyComponent={<Text style={styles.emptyText}>No messages yet. Say hello to {friendName}.</Text>} />}
    {(replyingTo || editing) && <View style={styles.modeBar}><View style={{ flex: 1 }}><Text style={styles.modeTitle}>{editing ? 'Editing message' : `Replying to ${replyingTo?.senderId === currentUserId ? 'yourself' : friendName}`}</Text><Text style={styles.modeText} numberOfLines={1}>{editing?.text || replyingTo?.text}</Text></View><TouchableOpacity onPress={() => { setReplyingTo(null); setEditing(null); setText(''); }}><Text style={styles.close}>×</Text></TouchableOpacity></View>}
    <View style={styles.composer}><TextInput style={styles.input} value={text} onChangeText={setText} placeholder={editing ? 'Edit message' : 'Type a message'} placeholderTextColor={THEME.textMuted} multiline maxLength={2000}/><TouchableOpacity style={[styles.sendButton, !text.trim() && styles.sendDisabled]} onPress={submit} disabled={!text.trim()}><Text style={styles.sendText}>{editing ? 'Save' : 'Send'}</Text></TouchableOpacity></View>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  container:{flex:1,backgroundColor:THEME.background},center:{flex:1,alignItems:'center',justifyContent:'center',padding:24},messageList:{padding:14,paddingBottom:10},emptyList:{flexGrow:1,justifyContent:'center'},loadOlder:{color:THEME.accent,fontSize:11,fontWeight:'800',textAlign:'center',paddingVertical:9},messageRow:{flexDirection:'row',marginBottom:7},myRow:{justifyContent:'flex-end'},theirRow:{justifyContent:'flex-start'},bubble:{maxWidth:'82%',paddingHorizontal:12,paddingTop:8,paddingBottom:5,borderRadius:15},myBubble:{backgroundColor:THEME.primary,borderBottomRightRadius:4},theirBubble:{backgroundColor:THEME.card,borderWidth:1,borderColor:THEME.border,borderBottomLeftRadius:4},pendingBubble:{opacity:.62},messageText:{color:THEME.text,fontSize:14,lineHeight:19},deletedText:{color:'#D1D5DB',fontStyle:'italic'},timeText:{color:'#D1D5DB',opacity:.72,fontSize:8,textAlign:'right',marginTop:3},dayRow:{alignItems:'center',marginVertical:9},dayText:{color:THEME.textMuted,fontSize:10,fontWeight:'800',paddingHorizontal:10,paddingVertical:4,borderRadius:10,backgroundColor:THEME.card},replyQuote:{borderLeftWidth:3,borderLeftColor:THEME.accent,paddingLeft:8,paddingVertical:3,marginBottom:6,backgroundColor:'rgba(0,0,0,.12)'},replyName:{color:THEME.accent,fontSize:9,fontWeight:'900'},replyText:{color:'#D1D5DB',fontSize:10,marginTop:2},modeBar:{flexDirection:'row',alignItems:'center',paddingHorizontal:13,paddingVertical:8,backgroundColor:THEME.card,borderTopWidth:1,borderTopColor:THEME.border},modeTitle:{color:THEME.accent,fontSize:10,fontWeight:'900'},modeText:{color:THEME.textMuted,fontSize:10,marginTop:2},close:{color:THEME.text,fontSize:24,paddingHorizontal:8},composer:{flexDirection:'row',alignItems:'flex-end',padding:9,borderTopWidth:1,borderTopColor:THEME.border,backgroundColor:THEME.card},input:{flex:1,minHeight:42,maxHeight:105,borderRadius:21,paddingHorizontal:15,paddingVertical:10,color:THEME.text,backgroundColor:THEME.background,borderWidth:1,borderColor:THEME.border},sendButton:{height:42,minWidth:62,marginLeft:7,paddingHorizontal:13,borderRadius:21,backgroundColor:THEME.accent,alignItems:'center',justifyContent:'center'},sendDisabled:{opacity:.4},sendText:{color:'#071512',fontWeight:'900'},emptyText:{color:THEME.textMuted,fontSize:13,textAlign:'center'},errorTitle:{color:THEME.text,fontSize:16,fontWeight:'700'},retry:{color:THEME.accent,marginTop:10,fontWeight:'700'},
});
