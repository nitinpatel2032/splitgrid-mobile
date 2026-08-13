type UnknownRecord = Record<string, unknown>;

export type NotificationDestination =
  | { kind: 'chat'; friendId: string; friendName: string }
  | { kind: 'expense'; expenseId: string }
  | { kind: 'project'; projectId: string }
  | { kind: 'friend'; friendId: string }
  | { kind: 'friends' }
  | { kind: 'group'; groupId: string }
  | { kind: 'groups' }
  | { kind: 'settlements'; groupId?: string }
  | { kind: 'activity' };

const asRecord = (value: unknown): UnknownRecord => {
  if (value && typeof value === 'object') return value as UnknownRecord;
  if (typeof value !== 'string') return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? parsed as UnknownRecord : {};
  } catch {
    return {};
  }
};

const asId = (value: unknown): string | undefined => {
  if (typeof value === 'string' || typeof value === 'number') {
    const normalized = String(value).trim();
    return normalized && normalized !== '[object Object]' ? normalized : undefined;
  }
  if (!value || typeof value !== 'object') return undefined;
  const record = value as UnknownRecord;
  return asId(record.id ?? record._id);
};

const normalizedType = (value: unknown) => String(value ?? '').trim().toLowerCase().replace(/[ -]+/g, '_');

export function normalizeNotificationData(value: unknown): UnknownRecord {
  const root = asRecord(value);
  const nested = asRecord(root.data ?? root.payload);
  const activity = asRecord(root.activity ?? root.activityId ?? nested.activity ?? nested.activityId);
  const entity = asRecord(root.entity ?? nested.entity);
  return { ...root, ...nested, ...activity, ...entity };
}

export function resolveChatNotification(dataValue: unknown, currentUserId?: string | null): Extract<NotificationDestination, { kind: 'chat' }> | null {
  const data = normalizeNotificationData(dataValue);
  const message = asRecord(data.message);
  const candidates = [data.friendId, data.senderId, data.receiverId, data.userId, message.senderId, message.receiverId]
    .map(asId)
    .filter((id): id is string => Boolean(id));
  const friendId = candidates.find((id) => !currentUserId || id !== String(currentUserId));
  return friendId
    ? { kind: 'chat', friendId, friendName: String(data.friendName ?? data.senderName ?? message.senderName ?? 'Friend') }
    : null;
}

export function resolveNotificationDestination(dataValue: unknown, currentUserId?: string | null): NotificationDestination {
  const data = normalizeNotificationData(dataValue);
  const type = normalizedType(data.type ?? data.event ?? data.notificationType);
  const entityModel = normalizedType(data.entityModel);
  const entityId = asId(data.entityId);

  if (['chat', 'message', 'friend_message', 'chat_message'].includes(type)) {
    return resolveChatNotification(data, currentUserId) ?? { kind: 'friends' };
  }

  if (['expense_deleted', 'expense_restored'].includes(type)) return { kind: 'activity' };

  if (['expense', 'expense_added', 'expense_created', 'new_expense', 'expense_edited'].includes(type) || entityModel === 'expense') {
    const expenseId = asId(data.expenseId) ?? entityId ?? asId(data.id);
    return expenseId ? { kind: 'expense', expenseId } : { kind: 'activity' };
  }

  if (['project', 'project_activity', 'project_updated', 'project_transaction'].includes(type) || entityModel === 'project') {
    const projectId = asId(data.projectId) ?? entityId ?? asId(data.id);
    return projectId ? { kind: 'project', projectId } : { kind: 'activity' };
  }

  if (['friend_request_accepted', 'friend_accepted', 'friendship_accepted'].includes(type)) {
    const friendId = asId(data.friendId) ?? asId(data.userId) ?? entityId;
    return friendId ? { kind: 'friend', friendId } : { kind: 'friends' };
  }

  if (['friend_request', 'friends_updated'].includes(type)) return { kind: 'friends' };

  if (['group_invitation', 'group_invite', 'group_invited'].includes(type)) return { kind: 'groups' };

  if (['payment_reminder', 'group_activity', 'group_updated', 'group_settings_updated', 'member_added', 'member_removed'].includes(type) || entityModel === 'group') {
    const groupId = asId(data.groupId) ?? entityId ?? asId(data.id);
    return groupId ? { kind: 'group', groupId } : { kind: 'groups' };
  }

  if (['settlement', 'settlement_logged', 'settlement_recorded', 'settlement_deleted', 'settlement_restored'].includes(type) || entityModel === 'settlement') {
    return { kind: 'settlements', groupId: asId(data.groupId) };
  }

  return { kind: 'activity' };
}
