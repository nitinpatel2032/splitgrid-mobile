import { io, Socket } from 'socket.io-client';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api/v1';
const SOCKET_URL = API_BASE_URL.replace('/api/v1', '');

export let socket: Socket | null = null;
let socketAccessToken: string | null = null;

export function connectSocket(userId: string, accessToken: string) {
  if (socket) {
    const tokenChanged = socketAccessToken !== accessToken;
    socketAccessToken = accessToken;
    socket.auth = { token: accessToken };
    if (socket.connected && tokenChanged) {
      socket.disconnect();
      socket.connect();
      return socket;
    }
    if (socket.connected) return socket;
    socket.connect();
    return socket;
  }

  socketAccessToken = accessToken;
  socket = io(SOCKET_URL, {
    transports: ['websocket'],
    autoConnect: true,
    auth: { token: accessToken },
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5_000,
  });

  socket.on('connect', () => {
    console.log('🔌 Connected to Socket.io server');
    socket?.emit('join_user', userId);
  });

  socket.on('disconnect', () => {
    console.log('🔌 Disconnected from Socket.io server');
  });

  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
  }
  socketAccessToken = null;
}
