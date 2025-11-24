import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
}

const SocketContext = createContext<SocketContextType>({
  socket: null,
  isConnected: false,
});

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};

interface SocketProviderProps {
  children: React.ReactNode;
}

export const SocketProvider: React.FC<SocketProviderProps> = ({ children }) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    let newSocket: Socket | null = null;

    try {
      const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5050';
      const token = localStorage.getItem('token');

      if (!token) {
        console.log('🔌 No token found, skipping socket connection');
        return;
      } console.log('🔌 Connecting to Socket.IO server...', BACKEND_URL);

      newSocket = io(BACKEND_URL, {
        auth: {
          token: token
        },
        autoConnect: true,
        timeout: 20000,
        transports: ['polling', 'websocket'], // Try polling first, then websocket
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
        upgrade: true,
        forceNew: false
      }); newSocket.on('connect', () => {
        console.log('✅ Socket.IO connected:', newSocket?.id);
        console.log('🚀 Transport used:', newSocket?.io?.engine?.transport?.name);
        setIsConnected(true);
      });

      newSocket.on('disconnect', (reason) => {
        console.log('❌ Socket.IO disconnected:', reason);
        setIsConnected(false);
      }); newSocket.on('connect_error', (error) => {
        console.error('🔌 Socket.IO connection error:', error);
        console.log('📊 Error details:', {
          message: error.message,
          stack: error.stack
        });
        setIsConnected(false);
      });

      newSocket.on('reconnect', (attemptNumber) => {
        console.log('🔄 Socket.IO reconnected after', attemptNumber, 'attempts');
        setIsConnected(true);
      });

      newSocket.on('reconnect_attempt', (attemptNumber) => {
        console.log('🔄 Socket.IO reconnection attempt:', attemptNumber);
      });

      newSocket.on('reconnect_error', (error) => {
        console.error('❌ Socket.IO reconnection error:', error);
      });

      newSocket.on('reconnect_failed', () => {
        console.error('❌ Socket.IO reconnection failed after all attempts');
        setIsConnected(false);
      });

      newSocket.on('auth-error', (error) => {
        console.error('🔐 Socket.IO auth error:', error);
        setIsConnected(false);
      });

      setSocket(newSocket);

    } catch (error) {
      console.error('🔌 Error initializing Socket.IO:', error);
      setIsConnected(false);
    }

    return () => {
      if (newSocket) {
        console.log('🔌 Cleaning up Socket.IO connection');
        try {
          newSocket.close();
        } catch (error) {
          console.error('Error closing socket:', error);
        }
      }
    };
  }, []);

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
};

export default SocketContext;