import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { api } from './api';

export const CHAT_REPLY_CATEGORY = 'chat-reply';
export const CHAT_REPLY_ACTION = 'reply';
export const CHAT_MARK_READ_ACTION = 'mark-read';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true }),
});

export async function registerPushNotifications(): Promise<void> {
  if (!Device.isDevice) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('messages', {
      name: 'Messages and invitations',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 120, 200],
      sound: 'default',
    });
  }
  await Notifications.setNotificationCategoryAsync(CHAT_REPLY_CATEGORY, [
    {
      identifier: CHAT_REPLY_ACTION,
      buttonTitle: 'Reply',
      textInput: { submitButtonTitle: 'Send', placeholder: 'Type a reply' },
      options: { opensAppToForeground: false },
    },
    {
      identifier: CHAT_MARK_READ_ACTION,
      buttonTitle: 'Mark as read',
      options: { opensAppToForeground: false },
    },
  ]);
  const current = await Notifications.getPermissionsAsync();
  const status = current.status === 'granted'
    ? current.status
    : (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
  if (!projectId) return;
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  await api.put('/users/me/push-token', { pushToken: token });
}
