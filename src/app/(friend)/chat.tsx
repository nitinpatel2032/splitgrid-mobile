import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { socket } from '../../services/socket';
import { useAuthStore } from '../../store/authStore';
import { THEME } from '../../ui/theme';

type Message = {
  _id: string;
  senderId: string;
  receiverId: string;
  text: string;
  createdAt: string;
};

export default function FriendChatScreen() {
  const params = useLocalSearchParams();
  const friendId = params.id as string;
  const friendName = (params.name as string) || 'Friend';
  const currentUserId = useAuthStore((state) => state.user?.id);
  const queryClient = useQueryClient();
  const listRef = useRef<FlatList<Message>>(null);
  const [text, setText] = useState('');

  const queryKey = ['friend-messages', friendId];
  const { data: messages = [], isLoading, isError, refetch } = useQuery<Message[]>({
    queryKey,
    queryFn: async () => {
      const response = await api.get(`/friends/${friendId}/messages`);
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      return response.data.data;
    },
    enabled: !!friendId,
  });

  const sendMessage = useMutation({
    mutationFn: async (messageText: string) => {
      const response = await api.post(`/friends/${friendId}/messages`, { text: messageText });
      return response.data.data as Message;
    },
    onSuccess: (message) => {
      queryClient.setQueryData<Message[]>(queryKey, (current = []) =>
        current.some((item) => item._id === message._id) ? current : [...current, message]
      );
    },
  });

  useEffect(() => {
    const handleMessage = (message: Message) => {
      if (message.senderId !== friendId && message.receiverId !== friendId) return;
      queryClient.setQueryData<Message[]>(queryKey, (current = []) =>
        current.some((item) => item._id === message._id) ? current : [...current, message]
      );
    };
    socket?.on('friend_message', handleMessage);
    return () => { socket?.off('friend_message', handleMessage); };
  }, [friendId, queryClient]);

  useEffect(() => {
    if (messages.length) requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
  }, [messages.length]);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || sendMessage.isPending) return;
    setText('');
    sendMessage.mutate(trimmed, { onError: () => setText(trimmed) });
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: friendName }} />

      {isLoading ? (
        <View style={styles.center}><ActivityIndicator color={THEME.accent} size="large" /></View>
      ) : isError ? (
        <View style={styles.center}>
          <Text style={styles.errorTitle}>Could not load messages</Text>
          <TouchableOpacity onPress={() => refetch()}><Text style={styles.retry}>Try again</Text></TouchableOpacity>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item._id}
          contentContainerStyle={[styles.messageList, messages.length === 0 && styles.emptyList]}
          renderItem={({ item }) => {
            const mine = item.senderId === currentUserId;
            return (
              <View style={[styles.messageRow, mine ? styles.myRow : styles.theirRow]}>
                <View style={[styles.bubble, mine ? styles.myBubble : styles.theirBubble]}>
                  <Text style={styles.messageText}>{item.text}</Text>
                  <Text style={styles.timeText}>
                    {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={<Text style={styles.emptyText}>No messages yet. Say hello to {friendName}.</Text>}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          keyboardShouldPersistTaps="handled"
        />
      )}

      <View style={styles.composer}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="Type a message"
          placeholderTextColor={THEME.textMuted}
          multiline
          maxLength={2000}
        />
        <TouchableOpacity
          style={[styles.sendButton, (!text.trim() || sendMessage.isPending) && styles.sendDisabled]}
          onPress={handleSend}
          disabled={!text.trim() || sendMessage.isPending}
        >
          {sendMessage.isPending ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.sendText}>Send</Text>}
        </TouchableOpacity>
      </View>
      {sendMessage.isError && <Text style={styles.sendError}>Message failed. Tap Send to retry.</Text>}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  messageList: { padding: 16, paddingBottom: 12 }, emptyList: { flexGrow: 1, justifyContent: 'center' },
  messageRow: { flexDirection: 'row', marginBottom: 9 }, myRow: { justifyContent: 'flex-end' }, theirRow: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '80%', paddingHorizontal: 13, paddingTop: 9, paddingBottom: 6, borderRadius: 16 },
  myBubble: { backgroundColor: THEME.primary, borderBottomRightRadius: 4 },
  theirBubble: { backgroundColor: THEME.card, borderWidth: 1, borderColor: THEME.border, borderBottomLeftRadius: 4 },
  messageText: { color: THEME.text, fontSize: 15, lineHeight: 20 },
  timeText: { color: '#D1D5DB', opacity: 0.75, fontSize: 9, textAlign: 'right', marginTop: 3 },
  emptyText: { color: THEME.textMuted, fontSize: 14, textAlign: 'center' },
  errorTitle: { color: THEME.text, fontSize: 16, fontWeight: '700' }, retry: { color: THEME.accent, marginTop: 10, fontWeight: '700' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', padding: 10, borderTopWidth: 1, borderTopColor: THEME.border, backgroundColor: THEME.card },
  input: { flex: 1, minHeight: 44, maxHeight: 110, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 11, color: THEME.text, backgroundColor: THEME.background, borderWidth: 1, borderColor: THEME.border },
  sendButton: { height: 44, minWidth: 64, marginLeft: 8, paddingHorizontal: 14, borderRadius: 22, backgroundColor: THEME.accent, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.45 }, sendText: { color: '#071512', fontWeight: '800' },
  sendError: { color: THEME.danger, backgroundColor: THEME.card, textAlign: 'center', fontSize: 11, paddingBottom: 5 },
});
