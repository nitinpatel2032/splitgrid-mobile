import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/authStore';
import { connectSocket, disconnectSocket, socket } from '../services/socket';
import { api } from '../services/api';

export function useWebSockets() {
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  // Fetch groups so we can join their socket rooms
  const { data: groups } = useQuery<any[]>({
    queryKey: ['groups'],
    queryFn: async () => {
      const { data } = await api.get('/groups');
      return data.data;
    },
    enabled: !!user?.id,
  });

  // Store user and groups in refs for connection listener access
  const userRef = useRef(user);
  const groupsRef = useRef(groups);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    groupsRef.current = groups;
  }, [groups]);

  useEffect(() => {
    if (!user?.id || !accessToken) {
      disconnectSocket();
      return;
    }

    // Connect to websocket server
    const activeSocket = connectSocket(user.id, accessToken);

    // Setup socket listeners
    const handleConnect = () => {
      console.log('🔌 Connected: joining rooms...');
      // Re-join user room
      if (userRef.current?.id) {
        activeSocket.emit('join_user', userRef.current.id);
      }
      // Re-join group rooms
      if (groupsRef.current && groupsRef.current.length > 0) {
        groupsRef.current.forEach((g: any) => {
          activeSocket.emit('join_group', g._id);
        });
      }
    };

    const handleNotificationsUpdated = () => {
      console.log('📡 Real-time update: notifications_updated');
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['group-invitations'] });
    };

    const handleFriendsUpdated = () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      queryClient.invalidateQueries({ queryKey: ['friends-pending'] });
      queryClient.invalidateQueries({ queryKey: ['friend-search'] });
    };

    const handleGroupDataUpdated = (data: any) => {
      console.log('📡 Real-time update: group_data_updated', data);
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      
      // OPTIMIZATION: If the current user triggered the update, ignore it on the socket channel
      // since the client already updated its state locally on HTTP resolution!
      if (data?.senderId && data.senderId === userRef.current?.id) {
        console.log('🚀 Ignoring socket event triggered by myself');
        return;
      }

      queryClient.invalidateQueries({ queryKey: ['groups'] });
      if (data?.groupId) {
        queryClient.invalidateQueries({ queryKey: ['group', data.groupId] });
        queryClient.invalidateQueries({ queryKey: ['group-details', data.groupId] });
        queryClient.invalidateQueries({ queryKey: ['group-balances', data.groupId] });
        queryClient.invalidateQueries({ queryKey: ['settlements', data.groupId] });
      }
    };

    const handleCommentsUpdated = (data: any) => {
      if (!data?.expenseId) return;
      queryClient.invalidateQueries({ queryKey: ['comments', data.expenseId] });
    };

    activeSocket.on('connect', handleConnect);
    activeSocket.on('notifications_updated', handleNotificationsUpdated);
    activeSocket.on('friends_updated', handleFriendsUpdated);
    activeSocket.on('group_data_updated', handleGroupDataUpdated);
    activeSocket.on('expense_comments_updated', handleCommentsUpdated);

    // If socket is already connected when hook mounts, trigger connection registration manually
    if (activeSocket.connected) {
      handleConnect();
    }

    return () => {
      activeSocket.off('connect', handleConnect);
      activeSocket.off('notifications_updated', handleNotificationsUpdated);
      activeSocket.off('friends_updated', handleFriendsUpdated);
      activeSocket.off('group_data_updated', handleGroupDataUpdated);
      activeSocket.off('expense_comments_updated', handleCommentsUpdated);
    };
  }, [user?.id, accessToken, queryClient]);

  // Join group rooms whenever groups list changes or updates
  useEffect(() => {
    const s = socket;
    if (s && s.connected && groups && groups.length > 0) {
      groups.forEach((g: any) => {
        s.emit('join_group', g._id);
      });
    }
  }, [groups]);
}
