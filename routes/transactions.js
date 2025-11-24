import express from "express";
import { Transaction } from "../models/Transaction.js";
import { Room } from "../models/Room.js";
import { User } from "../models/User.js";
import { authenticateToken } from "./auth.js";

const router = express.Router();

console.log("💰 Transaction routes loaded");

// Helper function to calculate room balances
const calculateRoomBalances = async (roomId, roomMembers) => {
  try {
    const transactions = await Transaction.find({ room: roomId })
      .populate('paidBy', 'name email')
      .populate('participants.user', 'name email');

    const balanceMap = new Map();
    
    // Initialize balances for all members
    roomMembers.forEach(member => {
      const userId = typeof member.user === 'object' ? member.user._id : member.user;
      const userName = typeof member.user === 'object' 
        ? member.user.name || member.user.email || 'Unknown User'
        : 'Unknown User';
      
      if (userId) {
        balanceMap.set(userId.toString(), {
          userId: userId.toString(),
          userName: userName,
          spent: 0,
          paid: 0,
          balance: 0,
          owes: [],
          owedBy: []
        });
      }
    });

    // Calculate spent and paid amounts
    transactions.forEach(txn => {
      const payerId = txn.paidBy._id.toString();
      const payerBalance = balanceMap.get(payerId);
      if (payerBalance) {
        payerBalance.paid += txn.amount;
      }

      txn.participants.forEach(participant => {
        const participantId = participant.user._id.toString();
        const participantBalance = balanceMap.get(participantId);
        if (participantBalance) {
          participantBalance.spent += participant.amount;
        }
      });
    });

    // Calculate net balances
    const balances = Array.from(balanceMap.values()).map(balance => ({
      ...balance,
      balance: balance.paid - balance.spent
    }));

    return balances;
  } catch (error) {
    console.error('Error calculating room balances:', error);
    return [];
  }
};

/**
 * POST /api/transactions/:roomId
 * Create a new transaction in a room
 * Body: { amount, description, participants }
 */
router.post("/:roomId", authenticateToken, async (req, res) => {
  try {
    const { roomId } = req.params;
    const { amount, description, participants } = req.body;
    const userId = req.userId;

    console.log(`💰 Creating transaction in room ${roomId} by user ${userId}`);
    console.log(`📝 Transaction details:`, {
      amount,
      description,
      participants,
    });

    // Validation
    if (!amount || amount <= 0) {
      return res.status(400).json({
        error: "Invalid amount",
        message: "Amount must be greater than 0",
      });
    }

    if (!description || !description.trim()) {
      return res.status(400).json({
        error: "Missing description",
        message: "Transaction description is required",
      });
    }

    if (
      !participants ||
      !Array.isArray(participants) ||
      participants.length === 0
    ) {
      return res.status(400).json({
        error: "Invalid participants",
        message: "At least one participant is required",
      });
    }

    // Check if room exists and user is a member
    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({
        error: "Room not found",
        message: "The specified room does not exist",
      });
    }

    // Check if user is a member of the room
    const isMember = room.members.some(
      (member) => member.user.toString() === userId
    );
    if (!isMember) {
      return res.status(403).json({
        error: "Access denied",
        message: "You are not a member of this room",
      });
    }

    // Fetch participant user details
    const participantUsers = await User.find({ _id: { $in: participants } });
    if (participantUsers.length !== participants.length) {
      return res.status(400).json({
        error: "Invalid participants",
        message: "Some participants do not exist",
      });
    }

    // Calculate equal split amount
    const splitAmount = Math.round((amount / participants.length) * 100) / 100;
    let totalSplit = splitAmount * participants.length;
    let difference = Math.round((amount - totalSplit) * 100) / 100;

    // Create participants array with amounts
    const participantsWithAmounts = participantUsers.map((user, index) => {
      let userAmount = splitAmount;

      // Add rounding difference to first participant
      if (index === 0 && difference !== 0) {
        userAmount = Math.round((userAmount + difference) * 100) / 100;
      }

      return {
        user: user._id,
        name: user.name,
        amount: userAmount,
      };
    });

    // Create transaction with authenticated user as payer
    const transaction = new Transaction({
      room: roomId,
      description: description.trim(),
      amount: parseFloat(amount),
      paidBy: userId, // Automatically set to authenticated user
      participants: participantsWithAmounts,
      createdBy: userId,
    });    await transaction.save();
    console.log(`✅ Transaction created successfully with ID: ${transaction._id}`);

    // Populate the transaction before sending response
    await transaction.populate([
      { path: "paidBy", select: "name email" },
      { path: "participants.user", select: "name email" },
      { path: "createdBy", select: "name email" },
    ]);

    res.status(201).json({
      message: "Transaction created successfully",
      transaction,
    });

    // Emit Socket.IO event to notify room members in real-time
    const io = req.app.get("socketio") || req.app.get("io");
    if (io) {
      console.log(`📡 Emitting transaction-added event to room_${roomId}`);
      console.log(`📊 Connected sockets in room:`, io.sockets.adapter.rooms.get(`room_${roomId}`)?.size || 0);
      
      io.to(`room_${roomId}`).emit("transaction-added", transaction);
      
      // Also emit balance update after a short delay
      setTimeout(async () => {
        try {
          // Calculate and emit updated balances
          const balances = await calculateRoomBalances(roomId, room.members);
          io.to(`room_${roomId}`).emit("balances-updated", balances);
          console.log(`📡 Emitted balances-updated event to room_${roomId}`);
        } catch (err) {
          console.error('Failed to calculate and emit balances:', err);
        }
      }, 100);
      
      console.log(`🔔 Socket.IO: Emitted transaction-added event to room_${roomId}`);
    } else {
      console.log("⚠️ Socket.IO instance not found, skipping real-time notification");
    }

    console.log(`🎉 Transaction creation successful for room: ${roomId}`);
  } catch (error) {
    console.error("❌ Transaction creation error:", error);

    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors).map((err) => err.message);
      return res.status(400).json({
        error: "Validation error",
        message: messages.join(", "),
      });
    }

    res.status(500).json({
      error: "Internal server error",
      message: "Failed to create transaction",
    });
  }
});

/**
 * GET /api/transactions/:roomId
 * Get all transactions for a room
 */
router.get("/:roomId", authenticateToken, async (req, res) => {
  try {
    const { roomId } = req.params;
    const userId = req.userId;

    console.log(
      `📋 Fetching transactions for room ${roomId} by user ${userId}`
    );

    // Check if room exists and user is a member
    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({
        error: "Room not found",
        message: "The specified room does not exist",
      });
    }

    // Check if user is a member of the room
    const isMember = room.members.some(
      (member) => member.user.toString() === userId
    );
    if (!isMember) {
      return res.status(403).json({
        error: "Access denied",
        message: "You are not a member of this room",
      });
    }

    // Fetch transactions
    const transactions = await Transaction.findByRoom(roomId);

    console.log(
      `✅ Found ${transactions.length} transactions for room ${roomId}`
    );

    res.json({
      transactions,
      count: transactions.length,
    });
  } catch (error) {
    console.error("❌ Get transactions error:", error);
    res.status(500).json({
      error: "Internal server error",
      message: "Failed to fetch transactions",
    });
  }
});

/**
 * Calculate settlements (who owes whom)
 */
const calculateSettlements = (balances) => {
  console.log("💱 Calculating settlements...");

  const settlements = [];
  const debtors = balances
    .filter((b) => b.balance < 0)
    .sort((a, b) => a.balance - b.balance);
  const creditors = balances
    .filter((b) => b.balance > 0)
    .sort((a, b) => b.balance - a.balance);

  console.log(
    `📊 Found ${debtors.length} debtors and ${creditors.length} creditors`
  );

  let i = 0,
    j = 0;
  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];

    const amount = Math.min(Math.abs(debtor.balance), creditor.balance);

    if (amount > 0.01) {
      // Only include settlements over 1 cent
      settlements.push({
        from: {
          userId: debtor.userId,
          name: debtor.name,
        },
        to: {
          userId: creditor.userId,
          name: creditor.name,
        },
        amount: Math.round(amount * 100) / 100,
      });
      console.log(
        `💸 Settlement: ${debtor.name} owes ${creditor.name} ₹${amount}`
      );
    }

    debtor.balance += amount;
    creditor.balance -= amount;

    if (Math.abs(debtor.balance) < 0.01) i++;
    if (creditor.balance < 0.01) j++;
  }

  console.log(`✅ Calculated ${settlements.length} settlements`);
  return settlements;
};

/**
 * GET /api/transactions/:roomId
 * Get all transactions for a room
 */
router.get("/:roomId", authenticateToken, async (req, res) => {
  try {
    const { roomId } = req.params;
    const userId = req.userId;

    console.log(
      `📋 Fetching transactions for room ${roomId} by user ${userId}`
    );

    // Check if room exists and user is a member
    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({
        error: "Room not found",
        message: "The specified room does not exist",
      });
    }

    // Check if user is a member of the room
    const isMember = room.members.some(
      (member) => member.user.toString() === userId
    );
    if (!isMember) {
      return res.status(403).json({
        error: "Access denied",
        message: "You are not a member of this room",
      });
    }

    // Fetch transactions
    const transactions = await Transaction.findByRoom(roomId);

    console.log(
      `✅ Found ${transactions.length} transactions for room ${roomId}`
    );

    res.json({
      transactions,
      count: transactions.length,
    });
  } catch (error) {
    console.error("❌ Get transactions error:", error);
    res.status(500).json({
      error: "Internal server error",
      message: "Failed to fetch transactions",
    });
  }
});

/**
 * GET /api/transactions/:roomId/balances
 * Get calculated balances for a room
 */
router.get("/:roomId/balances", authenticateToken, async (req, res) => {
  try {
    const { roomId } = req.params;
    const userId = req.userId;

    console.log(`⚖️ Calculating balances for room ${roomId} by user ${userId}`);

    // Check if room exists and user is a member
    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({
        error: "Room not found",
        message: "The specified room does not exist",
      });
    }

    // Check if user is a member of the room
    const isMember = room.members.some(
      (member) => member.user.toString() === userId
    );
    if (!isMember) {
      return res.status(403).json({
        error: "Access denied",
        message: "You are not a member of this room",
      });
    }

    // Calculate balances
    const balances = await Transaction.calculateRoomBalances(roomId);

    console.log(`✅ Balance calculation completed for room ${roomId}`);

    res.json({
      balances,
      roomId,
    });
  } catch (error) {
    console.error("❌ Balance calculation error:", error);
    res.status(500).json({
      error: "Internal server error",
      message: "Failed to calculate balances",
    });
  }
});

/**
 * PUT /api/transactions/:roomId/:transactionId
 * Update an existing transaction
 * Body: { description?, amount?, participants? }
 */
router.put("/:roomId/:transactionId", authenticateToken, (req, res) => {
  try {
    const { roomId, transactionId } = req.params;
    const { description, amount, participants } = req.body;
    const userId = req.userId;

    const room = rooms.get(roomId);
    if (!room) {
      return res.status(404).json({
        error: "Room not found",
        message: "Room does not exist",
      });
    }

    // Check if user is a member of the room
    const isMember = room.members.some((member) => member.userId === userId);
    if (!isMember) {
      return res.status(403).json({
        error: "Access denied",
        message: "You are not a member of this room",
      });
    }

    // Find transaction
    const transactionIndex = room.transactions.findIndex(
      (t) => t.id === transactionId
    );
    if (transactionIndex === -1) {
      return res.status(404).json({
        error: "Transaction not found",
        message: "Transaction does not exist",
      });
    }

    const transaction = room.transactions[transactionIndex];

    // Check if user can edit (creator or room admin)
    const userMember = room.members.find((m) => m.userId === userId);
    const canEdit =
      transaction.createdBy === userId || userMember.role === "admin";

    if (!canEdit) {
      return res.status(403).json({
        error: "Access denied",
        message: "You can only edit transactions you created",
      });
    }

    // Update transaction
    const oldAmount = transaction.amount;

    if (description !== undefined) transaction.description = description;
    if (amount !== undefined) {
      if (amount <= 0) {
        return res.status(400).json({
          error: "Invalid amount",
          message: "Amount must be greater than 0",
        });
      }
      transaction.amount = Math.round(amount * 100) / 100;
    }

    if (participants !== undefined) {
      if (!Array.isArray(participants) || participants.length === 0) {
        return res.status(400).json({
          error: "Invalid participants",
          message: "At least one participant is required",
        });
      }

      // Validate all participants are room members
      const participantUsers = participants.map((participantId) => {
        const member = room.members.find((m) => m.userId === participantId);
        if (!member) {
          throw new Error(`Participant ${participantId} is not a room member`);
        }
        return member;
      });

      transaction.participants = participantUsers.map((p) => ({
        userId: p.userId,
        name: p.name,
      }));
      transaction.split = calculateSplit(transaction.amount, participantUsers);
    }

    transaction.updatedAt = new Date().toISOString();

    // Update room total expenses
    room.totalExpenses =
      Math.round((room.totalExpenses - oldAmount + transaction.amount) * 100) /
      100;

    // Calculate updated balances
    const balanceData = calculateRoomBalances(room);

    // Emit socket event
    io.emit("transactionUpdated", {
      roomId,
      transaction,
      balances: balanceData,
    });

    res.json({
      message: "Transaction updated successfully",
      transaction,
      balances: balanceData,
    });
  } catch (error) {
    console.error("Update transaction error:", error);
    res.status(500).json({
      error: "Internal server error",
      message: error.message || "Failed to update transaction",
    });
  }
});

/**
 * DELETE /api/transactions/:roomId/:transactionId
 * Delete a transaction
 */
router.delete("/:roomId/:transactionId", authenticateToken, (req, res) => {
  try {
    const { roomId, transactionId } = req.params;
    const userId = req.userId;

    const room = rooms.get(roomId);
    if (!room) {
      return res.status(404).json({
        error: "Room not found",
        message: "Room does not exist",
      });
    }

    // Check if user is a member of the room
    const isMember = room.members.some((member) => member.userId === userId);
    if (!isMember) {
      return res.status(403).json({
        error: "Access denied",
        message: "You are not a member of this room",
      });
    }

    // Find transaction
    const transactionIndex = room.transactions.findIndex(
      (t) => t.id === transactionId
    );
    if (transactionIndex === -1) {
      return res.status(404).json({
        error: "Transaction not found",
        message: "Transaction does not exist",
      });
    }

    const transaction = room.transactions[transactionIndex];

    // Check if user can delete (creator or room admin)
    const userMember = room.members.find((m) => m.userId === userId);
    const canDelete =
      transaction.createdBy === userId || userMember.role === "admin";

    if (!canDelete) {
      return res.status(403).json({
        error: "Access denied",
        message: "You can only delete transactions you created",
      });
    }

    // Remove transaction
    room.transactions.splice(transactionIndex, 1);
    room.totalExpenses =
      Math.round((room.totalExpenses - transaction.amount) * 100) / 100;

    // Calculate updated balances
    const balanceData = calculateRoomBalances(room);

    // Emit socket event
    io.emit("transactionDeleted", {
      roomId,
      transactionId,
      balances: balanceData,
    });

    res.json({
      message: "Transaction deleted successfully",
      balances: balanceData,
    });
  } catch (error) {
    console.error("Delete transaction error:", error);
    res.status(500).json({
      error: "Internal server error",
      message: "Failed to delete transaction",
    });
  }
});

export default router;
