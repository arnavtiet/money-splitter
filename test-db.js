import dotenv from "dotenv";
import {
  connectDatabase,
  checkDatabaseHealth,
  disconnectDatabase,
} from "./config/database.js";

// Load environment variables
dotenv.config();

console.log("🧪 Database Connection Test");
console.log("===========================");

console.log("🔍 Environment Variables:");
console.log("MONGODB_URI:", process.env.MONGODB_URI ? "Set" : "Not Set");
console.log("NODE_ENV:", process.env.NODE_ENV || "development");

async function testConnection() {
  try {
    console.log("\n🔄 Testing database connection...");

    // Test connection
    await connectDatabase();

    // Check health
    const health = checkDatabaseHealth();
    console.log("📊 Database Health:", health);

    if (health.isConnected) {
      console.log("✅ Database connection test successful!");
    } else {
      console.log("❌ Database connection test failed!");
    }

    // Disconnect
    await disconnectDatabase();
  } catch (error) {
    console.error("❌ Database test error:", error.message);
    console.error("💡 Possible solutions:");
    console.error("   1. Make sure MongoDB is running locally");
    console.error("   2. Check if port 27017 is available");
    console.error(
      "   3. Install MongoDB: https://www.mongodb.com/try/download/community"
    );
    console.error("   4. Start MongoDB service: mongod --dbpath /path/to/data");
  }
}

testConnection();
