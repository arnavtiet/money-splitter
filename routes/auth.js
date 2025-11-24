import express from "express";
import jwt from "jsonwebtoken";
import { User } from "../models/User.js";

const router = express.Router();

console.log("🔐 Authentication routes loaded");

/**
 * Generate JWT token for authenticated user
 */
const generateToken = (userId) => {
  return jwt.sign(
    { id: userId, userId }, // Include both id and userId for compatibility
    process.env.JWT_SECRET,
    { expiresIn: "24h" }
  );
};

/**
 * POST /api/auth/signup
 * Create a new user account
 * Body: { email, password, name }
 */
router.post("/signup", async (req, res) => {
  try {
    console.log("📝 Signup attempt:", {
      email: req.body.email,
      name: req.body.name,
    });

    const { email, password, name } = req.body;

    // Validation
    if (!email || !password || !name) {
      console.log("❌ Signup validation failed: Missing required fields");
      return res.status(400).json({
        error: "Missing required fields",
        message: "Email, password, and name are required",
      });
    }

    console.log("🔍 Checking if user already exists...");

    // Check if user already exists
    const existingUser = await User.findByEmail(email);
    if (existingUser) {
      console.log(`❌ Signup failed: User with email ${email} already exists`);
      return res.status(409).json({
        error: "User already exists",
        message: "An account with this email already exists",
      });
    }

    console.log("✅ Email is available, creating new user...");

    // Create user (password will be hashed automatically by the schema pre-save hook)
    const user = new User({
      name,
      email,
      password,
    });

    await user.save();
    console.log(`✅ User created successfully with ID: ${user._id}`);

    // Generate token
    const token = generateToken(user._id);
    console.log(`🎫 JWT token generated for user: ${user._id}`);

    // Return user data (password excluded by schema toJSON transform)
    res.status(201).json({
      message: "User created successfully",
      user,
      token,
    });

    console.log(`🎉 Signup successful for: ${email}`);
  } catch (error) {
    console.error("❌ Signup error:", error);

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
      message: "Failed to create user account",
    });
  }
});

/**
 * POST /api/auth/login
 * Authenticate user and return token
 * Body: { email, password }
 */
router.post("/login", async (req, res) => {
  try {
    console.log("🔑 Login attempt:", { email: req.body.email });

    const { email, password } = req.body;

    // Validation
    if (!email || !password) {
      console.log("❌ Login validation failed: Missing credentials");
      return res.status(400).json({
        error: "Missing credentials",
        message: "Email and password are required",
      });
    }

    console.log("🔍 Looking up user...");

    // Find user by email
    const user = await User.findByEmail(email);
    if (!user) {
      console.log(`❌ Login failed: No user found with email ${email}`);
      return res.status(401).json({
        error: "Invalid credentials",
        message: "Email or password is incorrect",
      });
    }

    console.log(`👤 User found: ${user.name} (${user._id})`);
    console.log("🔐 Verifying password...");

    // Verify password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      console.log(`❌ Login failed: Invalid password for ${email}`);
      return res.status(401).json({
        error: "Invalid credentials",
        message: "Email or password is incorrect",
      });
    }

    console.log("✅ Password verified successfully");

    // Update last login
    await user.updateLastLogin();

    // Generate token
    const token = generateToken(user._id);
    console.log(`🎫 JWT token generated for user: ${user._id}`);

    // Return user data (password excluded by schema toJSON transform)
    res.json({
      message: "Login successful",
      user,
      token,
    });

    console.log(`🎉 Login successful for: ${email}`);
  } catch (error) {
    console.error("❌ Login error:", error);
    res.status(500).json({
      error: "Internal server error",
      message: "Failed to authenticate user",
    });
  }
});

/**
 * GET /api/auth/me
 * Get current user profile (requires authentication)
 */
router.get("/me", authenticateToken, async (req, res) => {
  try {
    console.log(`👤 Profile request for user: ${req.userId}`);

    const user = await User.findById(req.userId).populate("rooms", "name code");
    if (!user) {
      console.log(`❌ User not found: ${req.userId}`);
      return res.status(404).json({
        error: "User not found",
        message: "User account no longer exists",
      });
    }

    console.log(`✅ Profile data retrieved for: ${user.name}`);

    res.json({
      user,
    });
  } catch (error) {
    console.error("❌ Get profile error:", error);
    res.status(500).json({
      error: "Internal server error",
      message: "Failed to retrieve user profile",
    });
  }
});

/**
 * Middleware to authenticate JWT token
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1]; // Bearer TOKEN

  console.log(`🔑 Token authentication attempt for: ${req.originalUrl}`);
  console.log(`🔍 Auth header: ${authHeader ? "Present" : "Missing"}`);
  console.log(`🎫 Token: ${token ? "Present" : "Missing"}`);

  if (!token) {
    console.log("❌ Authentication failed: No token provided");
    return res.status(401).json({
      error: "Access denied",
      message: "No token provided",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // Use both id and userId for compatibility
    req.userId = decoded.userId || decoded.id;
    console.log(`✅ Token verified for user: ${req.userId}`);
    console.log(`🔍 Decoded token:`, {
      id: decoded.id,
      userId: decoded.userId,
    });
    next();
  } catch (err) {
    console.log("❌ Authentication failed: Invalid token");
    console.log("🔍 Token error:", err.message);
    console.log("🔍 JWT_SECRET exists:", !!process.env.JWT_SECRET);
    return res.status(403).json({
      error: "Invalid token",
      message: "Token is invalid or expired",
    });
  }
}

// Export both router and middleware for use in other files
export default router;
export { authenticateToken };
