import mongoose from "mongoose";

/**
 * Transaction Schema for MongoDB
 */
const transactionSchema = new mongoose.Schema(
  {
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      required: true,
    },
    description: {
      type: String,
      required: [true, "Transaction description is required"],
      trim: true,
      minlength: [1, "Description must be at least 1 character long"],
      maxlength: [200, "Description cannot exceed 200 characters"],
    },
    amount: {
      type: Number,
      required: [true, "Transaction amount is required"],
      min: [0.01, "Amount must be greater than 0"],
      validate: {
        validator: function (value) {
          return Number.isFinite(value) && value > 0;
        },
        message: "Amount must be a valid positive number",
      },
    },
    currency: {
      type: String,
      default: "INR",
      uppercase: true,
      maxlength: 3,
    },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    participants: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        name: {
          type: String,
          required: true,
        },
        amount: {
          type: Number,
          required: true,
          min: [0, "Participant amount cannot be negative"],
        },
      },
    ],
    category: {
      type: String,
      default: "General",
      trim: true,
      maxlength: 50,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for faster lookups
transactionSchema.index({ room: 1, createdAt: -1 });
transactionSchema.index({ paidBy: 1 });
transactionSchema.index({ "participants.user": 1 });
transactionSchema.index({ createdBy: 1 });

// Virtual for calculating split amounts
transactionSchema.virtual("splitAmount").get(function () {
  if (this.participants && this.participants.length > 0) {
    return this.amount / this.participants.length;
  }
  return 0;
});

// Method to calculate equal split
transactionSchema.methods.calculateEqualSplit = function () {
  console.log(`💰 Calculating equal split for transaction ${this._id}`);
  console.log(
    `📊 Amount: ${this.amount}, Participants: ${this.participants.length}`
  );

  if (!this.participants || this.participants.length === 0) {
    console.error(`❌ No participants found for transaction ${this._id}`);
    return [];
  }

  const splitAmount =
    Math.round((this.amount / this.participants.length) * 100) / 100;
  console.log(`💵 Split amount per person: ${splitAmount}`);

  // Handle rounding differences
  let totalSplit = splitAmount * this.participants.length;
  let difference = Math.round((this.amount - totalSplit) * 100) / 100;

  console.log(`🔢 Total split: ${totalSplit}, Difference: ${difference}`);

  const splits = this.participants.map((participant, index) => {
    let amount = splitAmount;

    // Add the difference to the first participant to handle rounding
    if (index === 0 && difference !== 0) {
      amount = Math.round((amount + difference) * 100) / 100;
      console.log(
        `⚖️  Added rounding difference ${difference} to first participant`
      );
    }

    return {
      user: participant.user,
      name: participant.name,
      amount: amount,
    };
  });

  console.log(`✅ Split calculation completed for transaction ${this._id}`);
  return splits;
};

// Pre-save middleware to calculate split amounts
transactionSchema.pre("save", function (next) {
  if (this.isModified("amount") || this.isModified("participants")) {
    console.log(`🔄 Recalculating split for transaction ${this._id || "new"}`);
    const splits = this.calculateEqualSplit();
    this.participants = splits;
  }
  next();
});

// Static method to find transactions by room
transactionSchema.statics.findByRoom = function (roomId, options = {}) {
  console.log(`🔍 Finding transactions for room: ${roomId}`);

  const query = this.find({
    room: roomId,
    isDeleted: false,
  });

  if (options.sort) {
    query.sort(options.sort);
  } else {
    query.sort({ createdAt: -1 }); // Most recent first
  }

  if (options.limit) {
    query.limit(options.limit);
  }
  return query
    .populate("paidBy", "name email")
    .populate("participants.user", "name email")
    .populate("createdBy", "name email");
};

// Static method to calculate room balances
transactionSchema.statics.calculateRoomBalances = async function (roomId) {
  console.log(`📊 Calculating balances for room: ${roomId}`);

  try {
    const transactions = await this.find({
      room: roomId,
      isDeleted: false,
    }).populate("paidBy participants.user");

    const balances = new Map();
    const userNames = new Map();

    // Process each transaction
    transactions.forEach((transaction) => {
      console.log(
        `🔄 Processing transaction: ${transaction._id} - ${transaction.description}`
      ); // Initialize payer balance if not exists
      if (!balances.has(transaction.paidBy._id.toString())) {
        balances.set(transaction.paidBy._id.toString(), 0);
        userNames.set(
          transaction.paidBy._id.toString(),
          transaction.paidBy.name
        );
      }

      // Add what the payer paid
      const payerId = transaction.paidBy._id.toString();
      balances.set(payerId, balances.get(payerId) + transaction.amount);

      // Subtract what each participant owes
      transaction.participants.forEach((participant) => {
        const participantId = participant.user._id.toString();

        if (!balances.has(participantId)) {
          balances.set(participantId, 0);
          userNames.set(participantId, participant.user.name);
        }

        balances.set(
          participantId,
          balances.get(participantId) - participant.amount
        );
      });
    });

    // Convert to array format
    const balanceArray = Array.from(balances.entries()).map(
      ([userId, balance]) => ({
        userId,
        name: userNames.get(userId),
        balance: Math.round(balance * 100) / 100,
      })
    );

    console.log(`✅ Balance calculation completed for room ${roomId}`);
    console.log(`📈 Balances:`, balanceArray);

    return balanceArray;
  } catch (error) {
    console.error(`❌ Error calculating balances for room ${roomId}:`, error);
    throw error;
  }
};

// Method to recalculate splits when room membership changes
transactionSchema.methods.recalculateSplits = function (newMemberCount) {
  console.log(
    `🔄 Recalculating splits for transaction ${this._id} with ${newMemberCount} members`
  );

  if (!newMemberCount || newMemberCount <= 0) {
    console.error(`❌ Invalid member count: ${newMemberCount}`);
    return;
  }

  const newSplitAmount = Math.round((this.amount / newMemberCount) * 100) / 100;
  let totalSplit = newSplitAmount * newMemberCount;
  let difference = Math.round((this.amount - totalSplit) * 100) / 100;

  console.log(
    `💵 New split amount per person: ${newSplitAmount}, Difference: ${difference}`
  );

  // Update existing participants' amounts
  this.participants = this.participants.map((participant, index) => {
    let amount = newSplitAmount;

    // Add rounding difference to first participant
    if (index === 0 && difference !== 0) {
      amount = Math.round((amount + difference) * 100) / 100;
    }

    return {
      ...participant,
      amount: amount,
    };
  });

  console.log(`✅ Splits recalculated for transaction ${this._id}`);
  return this.participants;
};

// Static method to recalculate all room transactions when membership changes
transactionSchema.statics.recalculateRoomTransactions = async function (
  roomId
) {
  console.log(`🔄 Recalculating all transactions for room: ${roomId}`);

  try {
    // Get room to find current member count
    const Room = mongoose.model("Room");
    const room = await Room.findById(roomId);

    if (!room) {
      console.error(`❌ Room ${roomId} not found`);
      return;
    }

    const memberCount = room.members.length;
    console.log(`👥 Current room member count: ${memberCount}`);

    // Get all transactions for this room
    const transactions = await this.find({
      room: roomId,
      isDeleted: false,
    });

    console.log(`📋 Found ${transactions.length} transactions to recalculate`);

    // Recalculate each transaction
    for (const transaction of transactions) {
      transaction.recalculateSplits(memberCount);
      await transaction.save();
      console.log(`✅ Updated transaction ${transaction._id}`);
    }

    console.log(
      `🎉 Successfully recalculated all transactions for room ${roomId}`
    );
    return true;
  } catch (error) {
    console.error(`❌ Error recalculating room transactions:`, error);
    throw error;
  }
};

export const Transaction = mongoose.model("Transaction", transactionSchema);
