import jwt from "jsonwebtoken";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

console.log("🔧 JWT Debug Test");
console.log("JWT_SECRET exists:", !!process.env.JWT_SECRET);
console.log("JWT_SECRET length:", process.env.JWT_SECRET?.length);

// Test token generation
const testUserId = "507f1f77bcf86cd799439011";
console.log("\n🎫 Generating test token...");

try {
  const token = jwt.sign(
    { id: testUserId, userId: testUserId },
    process.env.JWT_SECRET,
    { expiresIn: "24h" }
  );

  console.log("✅ Token generated successfully");
  console.log("Token:", token.substring(0, 50) + "...");

  // Test token verification
  console.log("\n🔍 Verifying token...");
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  console.log("✅ Token verified successfully");
  console.log("Decoded:", decoded);
} catch (error) {
  console.error("❌ JWT Error:", error.message);
}

export {};
