import mongoose from "mongoose";

let isConnected = false;

/**
 * Connect to MongoDB database
 */
export const connectDatabase = async () => {
  try {
    if (isConnected) {
      console.log("🗄️  Already connected to MongoDB");
      return;
    }

    const MONGODB_URI =
      process.env.MONGODB_URI || "mongodb://localhost:27017/money-splitter";

    if (!MONGODB_URI) {
      throw new Error("MONGODB_URI environment variable is not defined");
    }

    console.log("🗄️  Connecting to MongoDB...");
    console.log(
      `🔗 Database URL: ${MONGODB_URI.replace(/\/\/.*:.*@/, "//***:***@")}`
    );
    const options = {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    };

    await mongoose.connect(MONGODB_URI, options);
    isConnected = true;

    console.log("✅ Successfully connected to MongoDB");
    console.log(`🏷️  Database: ${mongoose.connection.name}`);
    console.log(
      `🌐 Host: ${mongoose.connection.host}:${mongoose.connection.port}`
    );
  } catch (error) {
    console.error("❌ MongoDB connection error:", error.message);
    console.error(
      "🔍 Make sure MongoDB is running and the connection string is correct"
    );

    // Don't exit process in development
    if (process.env.NODE_ENV === "production") {
      process.exit(1);
    } else {
      console.log("⚠️  Continuing in development mode without database");
    }
  }
};

/**
 * Disconnect from MongoDB database
 */
export const disconnectDatabase = async () => {
  try {
    if (!isConnected) {
      console.log("🗄️  Not connected to MongoDB");
      return;
    }

    await mongoose.disconnect();
    isConnected = false;
    console.log("✅ Disconnected from MongoDB");
  } catch (error) {
    console.error("❌ Error disconnecting from MongoDB:", error.message);
  }
};

/**
 * Setup database event listeners
 */
export const setupDatabaseEventListeners = () => {
  mongoose.connection.on("connected", () => {
    console.log("🔗 Mongoose connected to MongoDB");
    isConnected = true;
  });

  mongoose.connection.on("disconnected", () => {
    console.log("💔 Mongoose disconnected from MongoDB");
    isConnected = false;
  });

  mongoose.connection.on("error", (error) => {
    console.error("❌ Mongoose connection error:", error.message);
    isConnected = false;
  });

  mongoose.connection.on("reconnected", () => {
    console.log("🔄 Mongoose reconnected to MongoDB");
    isConnected = true;
  });

  // Graceful shutdown
  process.on("SIGINT", async () => {
    await disconnectDatabase();
    console.log("👋 MongoDB connection closed through app termination");
  });
};

/**
 * Check database health
 */
export const checkDatabaseHealth = () => {
  const readyState = mongoose.connection.readyState;
  const states = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };

  return {
    status: states[readyState] || "unknown",
    isConnected: readyState === 1,
    host: mongoose.connection.host,
    port: mongoose.connection.port,
    name: mongoose.connection.name,
  };
};

export default connectDatabase;
