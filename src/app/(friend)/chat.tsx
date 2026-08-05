import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { connectSocket } from '../../services/socket';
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
  const accessToken = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient(); const listRef = useRef<FlatList<Message>>(null);
  const initialScrollDone = useRef(false);
  const [text, setText] = useState(''); const [replyingTo, setReplyingTo] = useState<Message | null>(null); const [editing, setEditing] = useState<Message | null>(null);
  const [olderCursor, setOlderCursor] = useState<string | null>(null); const [loadingOlder, setLoadingOlder] = useState(false);
  const [actionMessage, setActionMessage] = useState<Message | null>(null); const [searchOpen, setSearchOpen] = useState(false); const [searchText, setSearchText] = useState('');
  const queryKey = ['friend-messages', friendId];
  const { data: messages = [], isLoading, isError, refetch } = useQuery<Message[]>({
    queryKey, queryFn: async () => { const response = await api.get(`/friends/${friendId}/messages`, { params: { limit: 40 } }); queryClient.setQueryData<any[]>(['friends'], (current = []) => current.map((friend) => String(friend.id) === String(friendId) ? { ...friend, unreadCount: 0 } : friend)); setOlderCursor(response.data.data.nextCursor); return response.data.data.items; }, enabled: !!friendId,
  });
  const normalizedSearch = searchText.trim();
  const { data: searchMessages = [], isFetching: searchLoading } = useQuery<Message[]>({
    queryKey: ['friend-messages-search', friendId, normalizedSearch],
    queryFn: async () => (await api.get(`/friends/${friendId}/messages`, { params: { limit: 100, search: normalizedSearch } })).data.data.items,
    enabled: !!friendId && normalizedSearch.length >= 2,
    staleTime: 10_000,
  });
  const displayedMessages = normalizedSearch.length >= 2 ? searchMessages : messages;
  const canModify = (message: Message) => message.senderId === currentUserId
    && Date.now() - new Date(message.createdAt).getTime() <= 24 * 60 * 60 * 1000;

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
    onError: (error: any) => Alert.alert('Cannot edit message', error.response?.data?.error || 'Please try again.'),
  });
  const deleteMessage = useMutation({
    mutationFn: async (id: string) => (await api.delete(`/friends/${friendId}/messages/${id}`)).data.data as Message,
    onSuccess: (message) => queryClient.setQueryData<Message[]>(queryKey, (current = []) => current.map((item) => item._id === message._id ? message : item)),
    onError: (error: any) => Alert.alert('Cannot delete message', error.response?.data?.error || 'Please try again.'),
  });
  const permanentlyDeleteMessage = useMutation({
    mutationFn: async (id: string) => api.delete(`/friends/${friendId}/messages/${id}`, { params: { permanent: 'true' } }),
    onSuccess: (_response, id) => queryClient.setQueryData<Message[]>(queryKey, (current = []) => current.filter((item) => item._id !== id)),
    onError: (error: any) => Alert.alert('Cannot permanently delete message', error.response?.data?.error || 'Please try again.'),
  });
  const clearChat = useMutation({
    mutationFn: async () => (await api.delete(`/friends/${friendId}/messages`)).data.data as { clearedCount: number },
    onSuccess: () => {
      queryClient.setQueryData<Message[]>(queryKey, []);
      queryClient.removeQueries({ queryKey: ['friend-messages-search', friendId] });
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      setOlderCursor(null); setSearchText(''); setSearchOpen(false); setReplyingTo(null); setEditing(null); setActionMessage(null);
    },
    onError: (error: any) => Alert.alert('Could not clear chat', error.response?.data?.error || 'Please try again.'),
  });

  useEffect(() => {
    if (!currentUserId || !accessToken) return;
    const activeSocket = connectSocket(currentUserId, accessToken);
    const add = (message: Message) => { if (message.senderId !== friendId && message.receiverId !== friendId) return; queryClient.setQueryData<Message[]>(queryKey, (current = []) => current.some((item) => item._id === message._id) ? current : [...current, message]); requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true })); };
    const update = (message: Message) => queryClient.setQueryData<Message[]>(queryKey, (current = []) => current.map((item) => item._id === message._id ? message : item));
    const remove = ({ messageId, deletedAt }: any) => queryClient.setQueryData<Message[]>(queryKey, (current = []) => current.map((item) => item._id === messageId ? { ...item, text: '', deletedAt } : item));
    const removePermanently = ({ messageId }: any) => queryClient.setQueryData<Message[]>(queryKey, (current = []) => current.filter((item) => item._id !== messageId));
    const refreshAfterReconnect = () => void queryClient.invalidateQueries({ queryKey });
    activeSocket.on('friend_message', add); activeSocket.on('friend_message_updated', update); activeSocket.on('friend_message_deleted', remove); activeSocket.on('friend_message_removed', removePermanently); activeSocket.on('connect', refreshAfterReconnect);
    return () => { activeSocket.off('friend_message', add); activeSocket.off('friend_message_updated', update); activeSocket.off('friend_message_deleted', remove); activeSocket.off('friend_message_removed', removePermanently); activeSocket.off('connect', refreshAfterReconnect); };
  }, [friendId, currentUserId, accessToken, queryClient]);

  const submit = () => {
    const value = text.trim(); if (!value) return; setText('');
    if (editing) { const target = editing; setEditing(null); editMessage.mutate({ id: target._id, value }, { onError: () => { setEditing(target); setText(value); } }); return; }
    const replyToId = replyingTo?._id; setReplyingTo(null); sendMessage.mutate({ value, replyToId });
  };
  const actions = (message: Message) => {
    if (message.pending) return;
    setActionMessage(message);
  };

  return <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
    <Stack.Screen options={{
      title: friendName,
      headerRight: () => <View style={styles.headerActions}><TouchableOpacity onPress={() => { setSearchOpen((value) => !value); setSearchText(''); }}><Text style={styles.headerSearch}>{searchOpen ? 'Close' : 'Search'}</Text></TouchableOpacity><TouchableOpacity disabled={clearChat.isPending || messages.length === 0} onPress={() => Alert.alert('Clear chat?', `This removes all messages with ${friendName} from your view only. It will not clear their chat.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Clear', style: 'destructive', onPress: () => clearChat.mutate() }])}><Text style={[styles.headerClear, (clearChat.isPending || messages.length === 0) && styles.headerDisabled]}>{clearChat.isPending ? 'Clearing...' : 'Clear'}</Text></TouchableOpacity></View>,
    }} />
    {searchOpen && <View style={styles.searchBar}>
      <TextInput autoFocus style={styles.searchInput} value={searchText} onChangeText={setSearchText} placeholder="Search messages" placeholderTextColor={THEME.textMuted} returnKeyType="search" />
      {searchLoading ? <ActivityIndicator color={THEME.accent} size="small" /> : normalizedSearch.length >= 2 ? <Text style={styles.searchCount}>{searchMessages.length}</Text> : null}
      {!!searchText && <TouchableOpacity onPress={() => setSearchText('')}><Text style={styles.searchClear}>×</Text></TouchableOpacity>}
    </View>}
    {isLoading ? <View style={styles.center}><ActivityIndicator color={THEME.accent} size="large" /></View> : isError ? <View style={styles.center}><Text style={styles.errorTitle}>Could not load messages</Text><TouchableOpacity onPress={() => refetch()}><Text style={styles.retry}>Try again</Text></TouchableOpacity></View> :
      <FlatList ref={listRef} data={displayedMessages} keyExtractor={(item) => item._id} contentContainerStyle={[styles.messageList, !displayedMessages.length && styles.emptyList]} keyboardShouldPersistTaps="handled" maintainVisibleContentPosition={{ minIndexForVisible: 0 }} onContentSizeChange={() => { if (!initialScrollDone.current && messages.length && !normalizedSearch) { initialScrollDone.current = true; listRef.current?.scrollToEnd({ animated: false }); } }} onScroll={({ nativeEvent }) => { if (!normalizedSearch && nativeEvent.contentOffset.y < 50) void loadOlder(); }} scrollEventThrottle={200}
        ListHeaderComponent={normalizedSearch ? null : (loadingOlder ? <ActivityIndicator color={THEME.accent} style={{ marginVertical: 8 }} /> : olderCursor ? <TouchableOpacity onPress={() => void loadOlder()}><Text style={styles.loadOlder}>Load earlier messages</Text></TouchableOpacity> : null)}
        renderItem={({ item, index }) => { const mine = item.senderId === currentUserId; const reply = typeof item.replyToId === 'object' ? item.replyToId : undefined; return <>
          {!sameDay(displayedMessages[index - 1]?.createdAt, item.createdAt) && <View style={styles.dayRow}><Text style={styles.dayText}>{dayLabel(item.createdAt)}</Text></View>}
          <TouchableOpacity activeOpacity={0.85} onLongPress={() => actions(item)} style={[styles.messageRow, mine ? styles.myRow : styles.theirRow]}>
            <View style={[styles.bubble, mine ? styles.myBubble : styles.theirBubble, item.pending && styles.pendingBubble]}>
              {reply && <View style={styles.replyQuote}><Text style={styles.replyName}>{reply.senderId === currentUserId ? 'You' : friendName}</Text><Text style={styles.replyText} numberOfLines={1}>{reply.deletedAt ? 'Message deleted' : reply.text}</Text></View>}
              <Text style={[styles.messageText, item.deletedAt && styles.deletedText]}>{item.deletedAt ? 'Message deleted' : item.text}</Text>
              <Text style={styles.timeText}>{item.editedAt ? 'edited · ' : ''}{item.pending ? 'sending · ' : ''}{new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
            </View>
          </TouchableOpacity></>; }} ListEmptyComponent={<Text style={styles.emptyText}>{normalizedSearch.length >= 2 ? 'No messages match your search.' : `No messages yet. Say hello to ${friendName}.`}</Text>} />}
    {(replyingTo || editing) && <View style={styles.modeBar}><View style={{ flex: 1 }}><Text style={styles.modeTitle}>{editing ? 'Editing message' : `Replying to ${replyingTo?.senderId === currentUserId ? 'yourself' : friendName}`}</Text><Text style={styles.modeText} numberOfLines={1}>{editing?.text || replyingTo?.text}</Text></View><TouchableOpacity onPress={() => { setReplyingTo(null); setEditing(null); setText(''); }}><Text style={styles.close}>×</Text></TouchableOpacity></View>}
    <Modal visible={!!actionMessage} transparent animationType="fade" onRequestClose={() => setActionMessage(null)}>
      <TouchableOpacity activeOpacity={1} style={styles.actionBackdrop} onPress={() => setActionMessage(null)}>
        <View style={styles.actionModal} onStartShouldSetResponder={() => true}>
          <View style={styles.actionHandle} />
          <Text style={styles.actionTitle}>Message actions</Text>
          <Text style={styles.actionPreview} numberOfLines={2}>{actionMessage?.deletedAt ? 'Message deleted' : actionMessage?.text}</Text>
          {!actionMessage?.deletedAt && <TouchableOpacity style={styles.actionButton} onPress={() => { const message = actionMessage!; setActionMessage(null); setEditing(null); setReplyingTo(message); }}><Text style={styles.actionButtonText}>↩ Reply</Text></TouchableOpacity>}
          {!!actionMessage && !actionMessage.deletedAt && canModify(actionMessage) && <TouchableOpacity style={styles.actionButton} onPress={() => { const message = actionMessage; setActionMessage(null); setReplyingTo(null); setEditing(message); setText(message.text); }}><Text style={styles.actionButtonText}>✎ Edit</Text></TouchableOpacity>}
          {!!actionMessage && !actionMessage.deletedAt && canModify(actionMessage) && <TouchableOpacity style={[styles.actionButton, styles.actionDanger]} onPress={() => { const id = actionMessage._id; setActionMessage(null); Alert.alert('Delete message?', 'It will show as deleted for both people.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => deleteMessage.mutate(id) }]); }}><Text style={styles.actionDangerText}>Delete</Text></TouchableOpacity>}
          {!!actionMessage?.deletedAt && canModify(actionMessage) && <TouchableOpacity style={[styles.actionButton, styles.actionDanger]} onPress={() => { const id = actionMessage._id; setActionMessage(null); Alert.alert('Delete permanently?', 'This cannot be restored.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete permanently', style: 'destructive', onPress: () => permanentlyDeleteMessage.mutate(id) }]); }}><Text style={styles.actionDangerText}>Delete permanently</Text></TouchableOpacity>}
          {!!actionMessage && actionMessage.senderId === currentUserId && !canModify(actionMessage) && <Text style={styles.expiredHint}>Edit and delete are available for 24 hours after sending.</Text>}
          <TouchableOpacity style={styles.actionClose} onPress={() => setActionMessage(null)}><Text style={styles.actionCloseText}>Close</Text></TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
    <View style={styles.composer}><TextInput style={styles.input} value={text} onChangeText={setText} placeholder={editing ? 'Edit message' : 'Type a message'} placeholderTextColor={THEME.textMuted} multiline maxLength={2000}/><TouchableOpacity style={[styles.sendButton, !text.trim() && styles.sendDisabled]} onPress={submit} disabled={!text.trim()}><Text style={styles.sendText}>{editing ? 'Save' : 'Send'}</Text></TouchableOpacity></View>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  container:{flex:1,backgroundColor:THEME.background},center:{flex:1,alignItems:'center',justifyContent:'center',padding:24},messageList:{padding:14,paddingBottom:10},emptyList:{flexGrow:1,justifyContent:'center'},loadOlder:{color:THEME.accent,fontSize:11,fontWeight:'800',textAlign:'center',paddingVertical:9},messageRow:{flexDirection:'row',marginBottom:7},myRow:{justifyContent:'flex-end'},theirRow:{justifyContent:'flex-start'},bubble:{maxWidth:'82%',paddingHorizontal:12,paddingTop:8,paddingBottom:5,borderRadius:15},myBubble:{backgroundColor:THEME.primary,borderBottomRightRadius:4},theirBubble:{backgroundColor:THEME.card,borderWidth:1,borderColor:THEME.border,borderBottomLeftRadius:4},pendingBubble:{opacity:.62},messageText:{color:THEME.text,fontSize:14,lineHeight:19},deletedText:{color:'#D1D5DB',fontStyle:'italic'},timeText:{color:'#D1D5DB',opacity:.72,fontSize:8,textAlign:'right',marginTop:3},dayRow:{alignItems:'center',marginVertical:9},dayText:{color:THEME.textMuted,fontSize:10,fontWeight:'800',paddingHorizontal:10,paddingVertical:4,borderRadius:10,backgroundColor:THEME.card},replyQuote:{borderLeftWidth:3,borderLeftColor:THEME.accent,paddingLeft:8,paddingVertical:3,marginBottom:6,backgroundColor:'rgba(0,0,0,.12)'},replyName:{color:THEME.accent,fontSize:9,fontWeight:'900'},replyText:{color:'#D1D5DB',fontSize:10,marginTop:2},modeBar:{flexDirection:'row',alignItems:'center',paddingHorizontal:13,paddingVertical:8,backgroundColor:THEME.card,borderTopWidth:1,borderTopColor:THEME.border},modeTitle:{color:THEME.accent,fontSize:10,fontWeight:'900'},modeText:{color:THEME.textMuted,fontSize:10,marginTop:2},close:{color:THEME.text,fontSize:24,paddingHorizontal:8},composer:{flexDirection:'row',alignItems:'flex-end',padding:9,borderTopWidth:1,borderTopColor:THEME.border,backgroundColor:THEME.card},input:{flex:1,minHeight:42,maxHeight:105,borderRadius:21,paddingHorizontal:15,paddingVertical:10,color:THEME.text,backgroundColor:THEME.background,borderWidth:1,borderColor:THEME.border},sendButton:{height:42,minWidth:62,marginLeft:7,paddingHorizontal:13,borderRadius:21,backgroundColor:THEME.accent,alignItems:'center',justifyContent:'center'},sendDisabled:{opacity:.4},sendText:{color:'#071512',fontWeight:'900'},emptyText:{color:THEME.textMuted,fontSize:13,textAlign:'center'},errorTitle:{color:THEME.text,fontSize:16,fontWeight:'700'},retry:{color:THEME.accent,marginTop:10,fontWeight:'700'},
  headerActions:{flexDirection:'row',alignItems:'center',gap:14},headerSearch:{color:THEME.accent,fontSize:12,fontWeight:'800'},headerClear:{color:THEME.danger,fontSize:12,fontWeight:'800'},headerDisabled:{opacity:.4},searchBar:{flexDirection:'row',alignItems:'center',gap:9,paddingHorizontal:12,paddingVertical:8,backgroundColor:THEME.card,borderBottomWidth:1,borderBottomColor:THEME.border},searchInput:{flex:1,minHeight:38,paddingHorizontal:13,paddingVertical:7,borderRadius:19,color:THEME.text,backgroundColor:THEME.background,borderWidth:1,borderColor:THEME.border},searchCount:{color:THEME.textMuted,fontSize:11,fontWeight:'800'},searchClear:{color:THEME.text,fontSize:23,paddingHorizontal:4},
  actionBackdrop:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(0,0,0,.7)'},actionModal:{paddingHorizontal:18,paddingTop:9,paddingBottom:20,borderTopLeftRadius:22,borderTopRightRadius:22,backgroundColor:THEME.card,borderWidth:1,borderColor:THEME.border},actionHandle:{width:38,height:4,alignSelf:'center',borderRadius:2,backgroundColor:THEME.border,marginBottom:14},actionTitle:{color:THEME.text,fontSize:18,fontWeight:'900'},actionPreview:{color:THEME.textMuted,fontSize:12,lineHeight:17,marginTop:4,marginBottom:9},actionButton:{minHeight:46,justifyContent:'center',paddingHorizontal:14,marginTop:8,borderRadius:11,backgroundColor:THEME.background,borderWidth:1,borderColor:THEME.border},actionButtonText:{color:THEME.text,fontSize:13,fontWeight:'800'},actionDanger:{borderColor:'rgba(239,68,68,.4)',backgroundColor:'rgba(239,68,68,.08)'},actionDangerText:{color:THEME.danger,fontSize:13,fontWeight:'900'},expiredHint:{color:THEME.warning,fontSize:11,lineHeight:16,marginTop:12},actionClose:{minHeight:45,alignItems:'center',justifyContent:'center',marginTop:14,borderRadius:11,backgroundColor:THEME.primary},actionCloseText:{color:'#FFF',fontSize:13,fontWeight:'900'},
});
