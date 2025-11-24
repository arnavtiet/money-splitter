import mongoose from "mongoose";
import bcrypt from "bcryptjs";

/**
 * User Schema for MongoDB
 */
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must be at least 2 characters long"],
      maxlength: [50, "Name cannot exceed 50 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
        "Please enter a valid email",
      ],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [6, "Password must be at least 6 characters long"],
    },
    rooms: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Room",
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLogin: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: function (doc, ret) {
        delete ret.password;
        return ret;
      },
    },
  }
);

// Hash password before saving
userSchema.pre("save", async function (next) {
  // Only hash password if it has been modified (or is new)
  if (!this.isModified("password")) return next();

  try {
    console.log(`🔐 Hashing password for user: ${this.email}`);
    const saltRounds = 12;
    this.password = await bcrypt.hash(this.password, saltRounds);
    console.log(`✅ Password hashed successfully for user: ${this.email}`);
    next();
  } catch (error) {
    console.error(`❌ Error hashing password for user: ${this.email}`, error);
    next(error);
  }
});

// Method to compare password
userSchema.methods.comparePassword = async function (candidatePassword) {
  try {
    console.log(`🔍 Comparing password for user: ${this.email}`);
    const isMatch = await bcrypt.compare(candidatePassword, this.password);
    console.log(
      `${isMatch ? "✅" : "❌"} Password comparison result for ${
        this.email
      }: ${isMatch}`
    );
    return isMatch;
  } catch (error) {
    console.error(`❌ Error comparing password for user: ${this.email}`, error);
    throw error;
  }
};

// Method to update last login
userSchema.methods.updateLastLogin = async function () {
  try {
    this.lastLogin = new Date();
    await this.save();
    console.log(`⏰ Updated last login for user: ${this.email}`);
  } catch (error) {
    console.error(
      `❌ Error updating last login for user: ${this.email}`,
      error
    );
  }
};

// Static method to find user by email
userSchema.statics.findByEmail = function (email) {
  console.log(`🔍 Looking up user by email: ${email}`);
  return this.findOne({ email: email.toLowerCase() });
};

export const User = mongoose.model("User", userSchema);
