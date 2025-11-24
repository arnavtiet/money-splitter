import mongoose from "mongoose";

/**
 * Room Schema for MongoDB
 */
const roomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Room name is required"],
      trim: true,
      minlength: [2, "Room name must be at least 2 characters long"],
      maxlength: [50, "Room name cannot exceed 50 characters"],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [200, "Description cannot exceed 200 characters"],
      default: "",
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      length: 6,
      match: [/^[A-Z0-9]{6}$/, "Room code must be 6 alphanumeric characters"],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    members: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        role: {
          type: String,
          enum: ["admin", "member"],
          default: "member",
        },
        joinedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    totalExpenses: {
      type: Number,
      default: 0,
      min: [0, "Total expenses cannot be negative"],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for faster lookups
roomSchema.index({ createdBy: 1 });
roomSchema.index({ "members.user": 1 });

// Generate unique room code
roomSchema.statics.generateRoomCode = async function () {
  let code;
  let attempts = 0;
  const maxAttempts = 10;

  do {
    attempts++;
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    code = "";
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    console.log(`🎲 Generated room code attempt ${attempts}: ${code}`);

    const existingRoom = await this.findOne({ code });
    if (!existingRoom) {
      console.log(`✅ Room code ${code} is unique and available`);
      return code;
    }

    console.log(`⚠️  Room code ${code} already exists, trying again...`);
  } while (attempts < maxAttempts);

  console.error(
    `❌ Failed to generate unique room code after ${maxAttempts} attempts`
  );
  throw new Error("Failed to generate unique room code");
};

// Method to add member to room
roomSchema.methods.addMember = function (userId, role = "member") {
  console.log(
    `👤 Adding member ${userId} to room ${this.code} with role: ${role}`
  );

  // Check if user is already a member
  const existingMember = this.members.find(
    (member) => member.user.toString() === userId.toString()
  );
  if (existingMember) {
    console.log(`⚠️  User ${userId} is already a member of room ${this.code}`);
    return false;
  }

  this.members.push({
    user: userId,
    role,
    joinedAt: new Date(),
  });

  console.log(`✅ Successfully added member ${userId} to room ${this.code}`);

  // Recalculate all transaction splits with new member count
  const Transaction = mongoose.model("Transaction");
  Transaction.recalculateRoomTransactions(this._id).catch((error) => {
    console.error(
      `❌ Failed to recalculate transactions after adding member:`,
      error
    );
  });

  return true;
};

// Method to remove member from room
roomSchema.methods.removeMember = function (userId) {
  console.log(`👤 Removing member ${userId} from room ${this.code}`);

  const memberIndex = this.members.findIndex(
    (member) => member.user.toString() === userId.toString()
  );
  if (memberIndex === -1) {
    console.log(`⚠️  User ${userId} is not a member of room ${this.code}`);
    return false;
  }

  this.members.splice(memberIndex, 1);
  console.log(
    `✅ Successfully removed member ${userId} from room ${this.code}`
  );
  return true;
};

// Method to check if user is admin
roomSchema.methods.isAdmin = function (userId) {
  const member = this.members.find(
    (member) => member.user.toString() === userId.toString()
  );
  return member && member.role === "admin";
};

// Method to check if user is member
roomSchema.methods.isMember = function (userId) {
  console.log(
    `🔍 [Room Model] Checking if user ${userId} is member of room ${this.code}`
  );

  const isMember = this.members.some((member) => {
    // Handle both populated and non-populated user references
    let memberId;
    if (typeof member.user === "object" && member.user !== null) {
      // User is populated (has _id property)
      memberId = member.user._id.toString();
    } else {
      // User is just an ObjectId string
      memberId = member.user.toString();
    }

    const currentUserId = userId.toString();
    console.log(
      `🔍 [Room Model] Comparing: "${memberId}" === "${currentUserId}" = ${
        memberId === currentUserId
      }`
    );
    return memberId === currentUserId;
  });

  console.log(`📋 [Room Model] Is member result: ${isMember}`);
  return isMember;
};

// Static method to find room by code
roomSchema.statics.findByCode = function (code) {
  console.log(`🔍 Looking up room by code: ${code}`);
  return this.findOne({ code: code.toUpperCase(), isActive: true });
};

export const Room = mongoose.model("Room", roomSchema);
