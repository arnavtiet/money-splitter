import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";

// Import database configuration
import {
  connectDatabase,
  setupDatabaseEventListeners,
  checkDatabaseHealth,
} from "./config/database.js";

// Import routes
import authRoutes from "./routes/auth.js";

import roomRoutes from "./routes/rooms.js";
import transactionRoutes from "./routes/transactions.js";

// Import socket handlers
import { handleSocketConnection } from "./socket/socketHandlers.js";

// Load environment variables
dotenv.config();

console.log("🚀 Starting Splitwise Backend Server...");
console.log(`📅 Timestamp: ${new Date().toISOString()}`);
console.log(`🌍 Environment: ${process.env.NODE_ENV || "development"}`);
console.log(`🔧 Node.js Version: ${process.version}`);

const app = express();
const server = createServer(app);

// Setup database event listeners
setupDatabaseEventListeners();

// Connect to database
await connectDatabase();

// Configure Socket.IO with CORS
const io = new Server(server, {
  cors: {
    origin: process.env.SOCKET_CORS_ORIGIN || "http://localhost:3000",
    methods: ["GET", "POST"],
    credentials: true,
  },
});

console.log("⚙️  Configuring middleware...");

// Middleware
app.use(helmet()); // Security headers
console.log("🛡️  Security headers configured");

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:8080",
    credentials: true,
  })
);
console.log(
  "🌐 CORS configured for:",
  process.env.FRONTEND_URL || "http://localhost:8080"
);

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: "Too many requests from this IP, please try again later.",
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);
console.log("⏱️  Rate limiting configured: 100 requests per 15 minutes");

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
console.log("📝 Body parsing configured");

// Make io available to routes
app.set("io", io);
app.set("socketio", io);
console.log('🔌 Socket.IO instance attached to Express app');

// Initialize Socket.IO handlers
handleSocketConnection(io);
console.log('🔌 Socket.IO connection handlers initialized');

console.log("🛣️  Setting up routes...");

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/rooms", roomRoutes);
app.use("/api/transactions", transactionRoutes);

console.log("✅ Authentication routes mounted at /api/auth");
console.log("✅ Room routes mounted at /api/rooms");
console.log("✅ Transaction routes mounted at /api/transactions");

// Health check endpoint
app.get("/api/health", (req, res) => {
  const dbHealth = checkDatabaseHealth();

  console.log("🏥 Health check requested");
  console.log("📊 Database status:", dbHealth);

  res.json({
    status: "OK",
    message: "Splitwise Backend Server is running",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || "development",
    database: dbHealth,
    version: "1.0.0",
  });
});

// 404 handler
app.use("*", (req, res) => {
  console.log(`❌ 404 - Route not found: ${req.method} ${req.originalUrl}`);
  console.log(`🌐 IP: ${req.ip}, User-Agent: ${req.get("User-Agent")}`);

  res.status(404).json({
    error: "Route not found",
    message: `Cannot ${req.method} ${req.originalUrl}`,
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error("❌ Global Error Handler:");
  console.error("🔍 Error:", err);
  console.error("📍 Stack:", err.stack);
  console.error("🛣️  Route:", req.method, req.originalUrl);
  console.error("🌐 IP:", req.ip);

  res.status(err.status || 500).json({
    error: "Internal Server Error",
    message:
      process.env.NODE_ENV === "development"
        ? err.message
        : "Something went wrong",
  });
});

console.log("🔌 Setting up Socket.IO...");

// Socket.IO connection handling
io.on("connection", (socket) => {
  console.log(`🔌 New Socket.IO connection: ${socket.id}`);
  console.log(`👥 Total connected clients: ${io.engine.clientsCount}`);
  handleSocketConnection(socket, io);
});

console.log("✅ Socket.IO configured and ready");

// Start server
const PORT = process.env.PORT || 5050;
server.listen(PORT, () => {
  console.log("");
  console.log("🎉 ================================");
  console.log("🚀 SPLITWISE BACKEND SERVER READY");
  console.log("🎉 ================================");
  console.log("");
  console.log(`📡 Server running on port ${PORT}`);
  console.log(`🌐 Local URL: http://localhost:${PORT}`);
  console.log(`🏥 Health check: http://localhost:${PORT}/api/health`);
  console.log(`📡 Socket.IO server ready for connections`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || "development"}`);
  console.log(`🗄️  Database: Connected to MongoDB`);
  console.log("");
  console.log("📋 Available API endpoints:");
  console.log("   • POST /api/auth/signup");
  console.log("   • POST /api/auth/login");
  console.log("   • GET  /api/auth/me");
  console.log("   • POST /api/rooms/create");
  console.log("   • POST /api/rooms/join");
  console.log("   • GET  /api/rooms");
  console.log("   • POST /api/transactions/:roomId");
  console.log("   • GET  /api/transactions/:roomId");
  console.log("");
  console.log("💡 Ready for frontend connections!");
  console.log("");
});

// Graceful shutdown
const gracefulShutdown = async (signal) => {
  console.log("");
  console.log(`🛑 ${signal} received, shutting down gracefully...`);

  // Close server
  server.close(async () => {
    console.log("🔌 HTTP server closed");

    // Close database connection
    try {
      const { disconnectDatabase } = await import("./config/database.js");
      await disconnectDatabase();
    } catch (error) {
      console.error("❌ Error disconnecting from database:", error);
    }

    console.log("👋 Shutdown complete");
    process.exit(0);
  });

  // Force close after 10 seconds
  setTimeout(() => {
    console.error(
      "❌ Could not close connections in time, forcefully shutting down"
    );
    process.exit(1);
  }, 10000);
};

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));

export { io };
