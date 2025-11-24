import { io, Socket } from 'socket.io-client';

// Socket.IO client setup
// TODO: Replace with actual backend URL when available
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';

let socket: Socket | null = null;

export const initializeSocket = (): Socket => {
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5,
    });

    // Event listeners for connection status
    socket.on('connect', () => {
      console.log('Connected to Socket.IO server');
    });

    socket.on('disconnect', () => {
      console.log('Disconnected from Socket.IO server');
    });

    socket.on('connect_error', (error) => {
      console.error('Socket.IO connection error:', error);
    });
  }

  return socket;
};

export const getSocket = (): Socket | null => {
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

// Socket event types for the money-splitting app
export interface RoomCreatedEvent {
  roomCode: string;
  roomId: string;
}

export interface UserJoinedEvent {
  userId: string;
  userName: string;
  roomCode: string;
}

export interface TransactionAddedEvent {
  transactionId: string;
  amount: number;
  paidBy: string;
  participants: string[];
  description: string;
  timestamp: Date;
}

export interface BalanceUpdateEvent {
  balances: Record<string, number>;
}
