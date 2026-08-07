import React from 'react';
import { ActivityIndicator, FlatList, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { createStyles } from '../screens/[id].styles';
import { useAppTheme, useThemedStyles } from '../../../ui/theme';

interface ExpenseComment {
  id: string;
  userId?: string;
  userName: string;
  timestamp: string;
  content: string;
  reactions?: Array<{ emoji: string; users?: string[] }>;
}
interface ExpenseCommentsModel {
  currentUserId?: string;
  editingCommentId: string | null;
  editingText: string;
  setEditingText: (text: string) => void;
  setEditingCommentId: (id: string | null) => void;
  handleSaveEdit: (id: string) => void;
  handleToggleReaction: (id: string, emoji: string) => void;
  handleShowEmojiPicker: (id: string) => void;
  handleDeleteComment: (id: string) => void;
  resolvedComments: ExpenseComment[];
  newComment: string;
  setNewComment: (text: string) => void;
  handlePostComment: () => void;
  postCommentMutation: { isPending: boolean };
}

export function ExpenseCommentsSection({ model }: { model: ExpenseCommentsModel }) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { currentUserId, editingCommentId, editingText, setEditingText, setEditingCommentId, handleSaveEdit, handleToggleReaction, handleShowEmojiPicker, handleDeleteComment, resolvedComments, newComment, setNewComment, handlePostComment, postCommentMutation } = model;
  const renderCommentItem = ({ item }: any) => {
    const isOwner = item.userId === currentUserId;
    const isEditing = editingCommentId === item.id;

    return (
      <View style={styles.commentCard}>
        <View style={styles.commentHeader}>
          <Text style={styles.commentUser}>{item.userName}</Text>
          <Text style={styles.commentTime}>{item.timestamp}</Text>
        </View>

        {isEditing ? (
          <View style={styles.editForm}>
            <TextInput
              style={styles.editInput}
              value={editingText}
              onChangeText={setEditingText}
              multiline
            />
            <View style={styles.editActionButtons}>
              <TouchableOpacity
                style={styles.editCancelBtn}
                onPress={() => setEditingCommentId(null)}
              >
                <Text style={styles.editCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.editSaveBtn}
                onPress={() => handleSaveEdit(item.id)}
              >
                <Text style={styles.editSaveText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View>
            <Text style={styles.commentContent}>{item.content}</Text>
            
            {/* Reactions Display list */}
            <View style={styles.reactionsContainer}>
              {item.reactions?.map((react: any) => {
                const hasReacted = react.users?.some((uId: string) => uId === currentUserId);
                return (
                  <TouchableOpacity
                    key={react.emoji}
                    style={[
                      styles.reactionBadge,
                      hasReacted && styles.reactionBadgeActive
                    ]}
                    onPress={() => handleToggleReaction(item.id, react.emoji)}
                  >
                    <Text style={styles.reactionBadgeText}>
                      {react.emoji} {react.users?.length || 0}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity
                style={styles.addReactionBtn}
                onPress={() => handleShowEmojiPicker(item.id)}
              >
                <Text style={styles.addReactionBtnText}>+ React</Text>
              </TouchableOpacity>
            </View>

            {/* Show Edit/Delete triggers for comment authors */}
            {isOwner && (
              <View style={styles.ownerActionsRow}>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => {
                    setEditingCommentId(item.id);
                    setEditingText(item.content);
                  }}
                >
                  <Text style={styles.actionBtnText}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, { marginLeft: 16 }]}
                  onPress={() => handleDeleteComment(item.id)}
                >
                  <Text style={[styles.actionBtnText, { color: theme.danger }]}>Delete</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </View>
    );
  };
  return <>{/* Discussion Board */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Comments</Text>
        <FlatList
          data={resolvedComments}
          keyExtractor={(item) => item.id}
          renderItem={renderCommentItem}
          scrollEnabled={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>No comments yet. Start the conversation!</Text>
            </View>
          }
        />

        {/* Input */}
        <View style={styles.commentInputRow}>
          <TextInput
            style={styles.commentInput}
            placeholder="Type a comment..."
            placeholderTextColor={theme.textMuted}
            value={newComment}
            onChangeText={setNewComment}
          />
          <TouchableOpacity style={styles.sendBtn} onPress={handlePostComment} disabled={postCommentMutation.isPending}>
            {postCommentMutation.isPending ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text style={styles.sendBtnText}>Post</Text>
            )}
          </TouchableOpacity>
        </View>
      </View></>;
}
