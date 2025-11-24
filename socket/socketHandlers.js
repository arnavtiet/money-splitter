import { Room } from "../models/Room.js";
import { User } from "../models/User.js";
import jwt from "jsonwebtoken";

/**
 * Handle Socket.IO connection and events
 */
export const handleSocketConnection = (io) => {
  io.on('connection', (socket) => {
    console.log('🔌 New socket connection:', socket.id);

    // Handle ping-pong for connection testing
    socket.on('ping', (data) => {
      console.log(`🏓 Ping received from ${socket.id}:`, data);
      socket.emit('pong', `Server pong: ${data} - ${new Date().toISOString()}`);
    });

    // Handle joining a room
    socket.on('join-room', (roomId) => {
      console.log(`👥 Socket ${socket.id} joining room: ${roomId}`);
      
      // Leave previous room if any
      if (socket.currentRoom) {
        socket.leave(`room_${socket.currentRoom}`);
      }
      
      // Join new room
      socket.join(`room_${roomId}`);
      socket.currentRoom = roomId;
      
      // Confirm room join
      socket.emit('room-joined', { 
        roomId, 
        message: 'Successfully joined room',
        socketId: socket.id,
        timestamp: new Date().toISOString()
      });
      
      // Log room statistics
      const roomSockets = io.sockets.adapter.rooms.get(`room_${roomId}`);
      console.log(`📊 Room ${roomId} now has ${roomSockets?.size || 0} connected sockets`);
      
      // Notify others in the room (optional)
      socket.to(`room_${roomId}`).emit('user-joined-room', {
        socketId: socket.id,
        roomId: roomId,
        timestamp: new Date().toISOString()
      });
    });

    // Handle leaving a room
    socket.on('leave-room', (roomId) => {
      console.log(`👋 Socket ${socket.id} leaving room: ${roomId}`);
      socket.leave(`room_${roomId}`);
      
      if (socket.currentRoom === roomId) {
        socket.currentRoom = null;
      }
      
      // Notify others in the room
      socket.to(`room_${roomId}`).emit('user-left-room', {
        socketId: socket.id,
        roomId: roomId,
        timestamp: new Date().toISOString()
      });
    });

    // Handle disconnect
    socket.on('disconnect', (reason) => {
      console.log(`🔌 Socket ${socket.id} disconnected:`, reason);
      
      if (socket.currentRoom) {
        socket.to(`room_${socket.currentRoom}`).emit('user-left-room', {
          socketId: socket.id,
          roomId: socket.currentRoom,
          reason: reason,
          timestamp: new Date().toISOString()
        });
      }
    });

    // Handle errors
    socket.on('error', (error) => {
      console.error(`❌ Socket ${socket.id} error:`, error);
    });
  });

  // Log Socket.IO server statistics periodically
  setInterval(() => {
    const connectedSockets = io.sockets.sockets.size;
    const totalRooms = io.sockets.adapter.rooms.size;
    console.log(`📊 Socket.IO Stats: ${connectedSockets} connected sockets, ${totalRooms} active rooms`);
  }, 60000); // Every minute
};

/**
 * Helper function to get online users in a room
 */
const getOnlineUsersInRoom = async (roomId, io) => {
  try {
    console.log(`👥 Getting online users for room: ${roomId}`);

    const room = io.sockets.adapter.rooms.get(roomId);
    if (!room) {
      console.log(`🔍 No active socket room found for: ${roomId}`);
      return [];
    }

    const onlineUsers = [];
    for (const socketId of room) {
      const socket = io.sockets.sockets.get(socketId);
      if (socket && socket.userId) {
        const user = await User.findById(socket.userId);
        if (user) {
          onlineUsers.push({
            userId: socket.userId,
            name: user.name,
            socketId,
          });
        }
      }
    }

    console.log(
      `👥 Found ${onlineUsers.length} online users in room ${roomId}`
    );
    return onlineUsers;
  } catch (error) {
    console.error("❌ Get online users error:", error);
    return [];
  }
};

/**
 * Utility functions for emitting events from API routes
 */

/**
 * Emit transaction added event to room members
 */
export const emitTransactionAdded = (io, roomId, transaction, balances) => {
  io.to(roomId).emit("transactionAdded", {
    roomId,
    transaction,
    balances,
  });
};

/**
 * Emit transaction updated event to room members
 */
export const emitTransactionUpdated = (io, roomId, transaction, balances) => {
  io.to(roomId).emit("transactionUpdated", {
    roomId,
    transaction,
    balances,
  });
};

/**
 * Emit transaction deleted event to room members
 */
export const emitTransactionDeleted = (io, roomId, transactionId, balances) => {
  io.to(roomId).emit("transactionDeleted", {
    roomId,
    transactionId,
    balances,
  });
};

/**
 * Emit user joined event to room members
 */
export const emitUserJoined = (io, roomId, newMember) => {
  io.to(roomId).emit("userJoined", {
    roomId,
    member: newMember,
  });
};

/**
 * Emit user added event to room members (when added by admin)
 */
export const emitUserAdded = (io, roomId, newMember) => {
  io.to(roomId).emit("userAdded", {
    roomId,
    member: newMember,
  });
};
