import express from "express";
import mongoose from "mongoose";
import { authenticateToken } from "./auth.js";
import { User } from "../models/User.js";
import { Room } from "../models/Room.js";
import { checkRoomMembership } from "../utils/roomHelpers.js";
import { io } from "../server.js";

const router = express.Router();

console.log("🏠 Room routes loaded");

/**
 * POST /api/rooms/create
 * Create a new room with unique code
 * Body: { name, description? }
 */
router.post("/create", authenticateToken, async (req, res) => {
  try {
    console.log(`🏠 Room creation attempt by user: ${req.userId}`);

    const { name, description = "" } = req.body;
    const userId = req.userId;

    if (!name) {
      console.log("❌ Room creation failed: Missing room name");
      return res.status(400).json({
        error: "Missing room name",
        message: "Room name is required",
      });
    }

    console.log(`🔍 Looking up user: ${userId}`);
    const user = await User.findById(userId);
    if (!user) {
      console.log(`❌ Room creation failed: User not found ${userId}`);
      return res.status(404).json({
        error: "User not found",
        message: "User account no longer exists",
      });
    }

    console.log(`👤 User found: ${user.name} (${user.email})`);
    console.log("🎲 Generating unique room code...");

    // Generate unique room code
    const roomCode = await Room.generateRoomCode();

    console.log(`✅ Room code generated: ${roomCode}`);
    console.log("💾 Creating room in database...");

    // Create room
    const room = new Room({
      name,
      description,
      code: roomCode,
      createdBy: userId,
      members: [
        {
          user: userId,
          role: "admin",
        },
      ],
    });

    await room.save();
    console.log(`✅ Room created with ID: ${room._id}`);

    // Add room to user's rooms array
    user.rooms.push(room._id);
    await user.save();
    console.log(`✅ Room added to user's room list`);

    // Populate the room data for response
    await room.populate("members.user", "name email");
    await room.populate("createdBy", "name email");

    res.status(201).json({
      message: "Room created successfully",
      room,
    });

    console.log(`🎉 Room creation successful: ${name} (${roomCode})`);
  } catch (error) {
    console.error("❌ Create room error:", error);

    // Handle MongoDB validation errors
    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors).map((err) => err.message);
      return res.status(400).json({
        error: "Validation error",
        message: messages.join(", "),
      });
    }

    res.status(500).json({
      error: "Internal server error",
      message: "Failed to create room",
    });
  }
});

/**
 * POST /api/rooms/join
 * Join an existing room using room code
 * Body: { roomCode }
 */
router.post("/join", authenticateToken, async (req, res) => {
  try {
    console.log(`🚪 Room join attempt by user: ${req.userId}`);

    const { roomCode } = req.body;
    const userId = req.userId;

    if (!roomCode) {
      console.log("❌ Room join failed: Missing room code");
      return res.status(400).json({
        error: "Missing room code",
        message: "Room code is required",
      });
    }

    console.log(`🔍 Looking up user: ${userId}`);
    const user = await User.findById(userId);
    if (!user) {
      console.log(`❌ Room join failed: User not found ${userId}`);
      return res.status(404).json({
        error: "User not found",
        message: "User account no longer exists",
      });
    }

    console.log(`👤 User found: ${user.name} (${user.email})`);
    console.log(`🔍 Looking up room with code: ${roomCode}`);

    const room = await Room.findByCode(roomCode);
    if (!room) {
      console.log(`❌ Room join failed: Invalid room code ${roomCode}`);
      return res.status(404).json({
        error: "Invalid room code",
        message: "Room not found with this code",
      });
    }

    console.log(`🏠 Room found: ${room.name} (${room._id})`);

    // Check if user is already a member
    if (room.isMember(userId)) {
      console.log(`⚠️  User ${userId} is already a member of room ${roomCode}`);
      return res.status(409).json({
        error: "Already a member",
        message: "You are already a member of this room",
      });
    }

    console.log("➕ Adding user to room...");

    // Add user to room
    room.addMember(userId, "member");
    await room.save();

    // Add room to user's rooms array
    user.rooms.push(room._id);
    await user.save();

    console.log(`✅ User added to room successfully`);

    // Populate the room data for response
    await room.populate("members.user", "name email");
    await room.populate("createdBy", "name email");

    // Emit socket event to notify other room members
    io.to(room._id.toString()).emit("userJoined", {
      roomId: room._id,
      member: {
        user: { _id: userId, name: user.name, email: user.email },
        role: "member",
        joinedAt: new Date(),
      },
    });

    res.json({
      message: "Successfully joined room",
      room,
    });

    // Emit Socket.IO event to notify room members
    const io = req.app.get("socketio") || req.app.get("io");
    if (io) {
      io.to(`room_${room._id}`).emit("member-joined", {
        room: {
          _id: room._id,
          name: room.name,
          members: room.members,
        },
        newMember: {
          _id: user._id,
          name: user.name,
          email: user.email,
        },
        timestamp: new Date().toISOString(),
      });
      console.log(
        `🔔 Socket.IO: Emitted member-joined event to room_${room._id}`
      );
    }

    console.log(`🎉 Room join successful: ${user.name} joined ${room.name}`);
  } catch (error) {
    console.error("❌ Join room error:", error);
    res.status(500).json({
      error: "Internal server error",
      message: "Failed to join room",
    });
  }
});

/**
 * GET /api/rooms/:roomId
 * Get room details including members and transactions
 */
router.get("/:roomId", authenticateToken, async (req, res) => {
  try {
    console.log(
      `🏠 Room details request for: ${req.params.roomId} by user: ${req.userId}`
    );

    const { roomId } = req.params;
    const userId = req.userId;

    // Validate MongoDB ObjectId format
    if (!mongoose.Types.ObjectId.isValid(roomId)) {
      console.log(`❌ Invalid room ID format: ${roomId}`);
      return res.status(400).json({
        error: "Invalid room ID",
        message: "Room ID must be a valid MongoDB ObjectId",
      });
    }

    const room = await Room.findById(roomId)
      .populate("members.user", "name email")
      .populate("createdBy", "name email");

    if (!room) {
      console.log(`❌ Room not found: ${roomId}`);
      return res.status(404).json({
        error: "Room not found",
        message: "Room does not exist",
      });
    }
    console.log(`🏠 Room found: ${room.name} (${room.code})`);
    console.log(`🔍 Checking membership for user: ${userId}`);

    // Check if user is a member of the room - using helper function
    const isMember = checkRoomMembership(room, userId);

    if (!isMember) {
      console.log(
        `❌ Access denied: User ${userId} is not a member of room ${roomId}`
      );
      return res.status(403).json({
        error: "Access denied",
        message: "You are not a member of this room",
        debug: {
          userId: userId,
          roomId: roomId,
          members: room.members.map((m) =>
            typeof m.user === "object" ? m.user._id : m.user
          ),
        },
      });
    }

    console.log(`✅ Access granted: User is a member of the room`);
    res.json({
      room,
    });
  } catch (error) {
    console.error("❌ Get room error:", error);
    res.status(500).json({
      error: "Internal server error",
      message: "Failed to fetch room details",
    });
  }
});

/**
 * GET /api/rooms/:roomId/debug
 * Debug endpoint to check room membership
 */
router.get("/:roomId/debug", authenticateToken, async (req, res) => {
  try {
    const { roomId } = req.params;
    const userId = req.userId;

    console.log(`🐛 Debug request for room ${roomId} by user ${userId}`);

    const room = await Room.findById(roomId)
      .populate("members.user", "name email")
      .populate("createdBy", "name email");

    if (!room) {
      return res.status(404).json({
        error: "Room not found",
        message: "Room does not exist",
      });
    }

    const membershipCheck = checkRoomMembership(room, userId);
    const modelMembershipCheck = room.isMember(userId);

    res.json({
      debug: true,
      roomId: room._id,
      roomName: room.name,
      roomCode: room.code,
      requestingUserId: userId,
      members: room.members.map((m) => ({
        _id: typeof m.user === "object" ? m.user._id : m.user,
        name: typeof m.user === "object" ? m.user.name : "Not populated",
        role: m.role,
        userType: typeof m.user,
        isRequester:
          (typeof m.user === "object"
            ? m.user._id.toString()
            : m.user.toString()) === userId.toString(),
      })),
      membershipResults: {
        helperFunction: membershipCheck,
        roomModel: modelMembershipCheck,
      },
    });
  } catch (error) {
    console.error("❌ Debug room error:", error);
    res.status(500).json({
      error: "Internal server error",
      message: "Failed to debug room",
    });
  }
});

/**
 * GET /api/rooms
 * Get all rooms for the authenticated user
 */
router.get("/", authenticateToken, async (req, res) => {
  try {
    console.log(`📋 User rooms request for: ${req.userId}`);

    const userId = req.userId;
    const user = await User.findById(userId).populate({
      path: "rooms",
      populate: {
        path: "members.user createdBy",
        select: "name email",
      },
    });

    if (!user) {
      console.log(`❌ User not found: ${userId}`);
      return res.status(404).json({
        error: "User not found",
        message: "User account no longer exists",
      });
    }

    console.log(`👤 User found: ${user.name}`);
    console.log(`🏠 Found ${user.rooms.length} rooms for user`);

    res.json({
      rooms: user.rooms,
    });
  } catch (error) {
    console.error("❌ Get user rooms error:", error);
    res.status(500).json({
      error: "Internal server error",
      message: "Failed to fetch user rooms",
    });
  }
});

/**
 * POST /api/rooms/:roomId/add-user
 * Add a user to room by email (admin only)
 * Body: { email }
 */
router.post("/:roomId/add-user", authenticateToken, async (req, res) => {
  try {
    console.log(
      `👥 Add user to room request: ${req.params.roomId} by user: ${req.userId}`
    );

    const { roomId } = req.params;
    const { email } = req.body;
    const userId = req.userId;

    if (!email) {
      console.log("❌ Add user failed: Missing email");
      return res.status(400).json({
        error: "Missing email",
        message: "Email is required",
      });
    }

    console.log(`🔍 Looking up room: ${roomId}`);
    const room = await Room.findById(roomId).populate(
      "members.user",
      "name email"
    );
    if (!room) {
      console.log(`❌ Room not found: ${roomId}`);
      return res.status(404).json({
        error: "Room not found",
        message: "Room does not exist",
      });
    }

    console.log(`🏠 Room found: ${room.name}`);

    // Check if requesting user is admin
    if (!room.isAdmin(userId)) {
      console.log(
        `❌ Access denied: User ${userId} is not admin of room ${roomId}`
      );
      return res.status(403).json({
        error: "Access denied",
        message: "Only room admins can add users",
      });
    }

    console.log(`✅ Admin access confirmed`);
    console.log(`🔍 Looking up target user by email: ${email}`);

    // Find user by email
    const targetUser = await User.findByEmail(email);
    if (!targetUser) {
      console.log(`❌ Target user not found: ${email}`);
      return res.status(404).json({
        error: "User not found",
        message: "No user found with this email",
      });
    }

    console.log(`👤 Target user found: ${targetUser.name} (${targetUser._id})`);

    // Check if user is already a member
    if (room.isMember(targetUser._id)) {
      console.log(
        `⚠️  User ${targetUser._id} is already a member of room ${roomId}`
      );
      return res.status(409).json({
        error: "User already in room",
        message: "This user is already a member of the room",
      });
    }

    console.log("➕ Adding user to room...");

    // Add user to room
    room.addMember(targetUser._id, "member");
    await room.save();

    // Add room to target user's rooms array
    targetUser.rooms.push(room._id);
    await targetUser.save();

    console.log(`✅ User added to room successfully`);

    const newMember = {
      user: {
        _id: targetUser._id,
        name: targetUser.name,
        email: targetUser.email,
      },
      role: "member",
      joinedAt: new Date(),
    };

    // Emit socket event
    io.to(roomId).emit("userAdded", {
      roomId,
      member: newMember,
    });

    res.json({
      message: "User added to room successfully",
      member: newMember,
    });

    console.log(
      `🎉 User add successful: ${targetUser.name} added to ${room.name}`
    );
  } catch (error) {
    console.error("❌ Add user to room error:", error);
    res.status(500).json({
      error: "Internal server error",
      message: "Failed to add user to room",
    });
  }
});

export default router;
