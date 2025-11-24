#!/bin/bash

echo "🚀 Starting MongoDB for Money Splitter App"
echo "========================================="

# Function to check if MongoDB is running
check_mongodb() {
    if pgrep mongod > /dev/null; then
        echo "✅ MongoDB is already running"
        return 0
    else
        echo "❌ MongoDB is not running"
        return 1
    fi
}

# Function to start MongoDB using different methods
start_mongodb() {
    echo "📡 Attempting to start MongoDB..."
    
    # Try systemctl (Linux systemd)
    if command -v systemctl > /dev/null; then
        echo "🔄 Trying systemctl (Linux)..."
        if sudo systemctl start mongod 2>/dev/null; then
            echo "✅ MongoDB started using systemctl"
            return 0
        fi
    fi
    
    # Try brew services (macOS)
    if command -v brew > /dev/null; then
        echo "🔄 Trying brew services (macOS)..."
        if brew services start mongodb-community 2>/dev/null || brew services start mongodb/brew/mongodb-community 2>/dev/null; then
            echo "✅ MongoDB started using brew services"
            return 0
        fi
    fi
    
    # Try manual start
    if command -v mongod > /dev/null; then
        echo "🔄 Starting MongoDB manually..."
        
        # Create data directory
        mkdir -p ./data/db
        
        echo "🚀 Starting MongoDB server..."
        echo "📝 Note: This will run in the background"
        mongod --dbpath ./data/db --fork --logpath ./data/mongodb.log
        
        if [ $? -eq 0 ]; then
            echo "✅ MongoDB started manually"
            return 0
        fi
    fi
    
    return 1
}

# Check if MongoDB is already running
if ! check_mongodb; then
    # Try to start MongoDB
    if ! start_mongodb; then
        echo "❌ Failed to start MongoDB"
        echo "💡 Possible solutions:"
        echo "   1. Install MongoDB: https://docs.mongodb.com/manual/installation/"
        echo "   2. macOS: brew install mongodb-community"
        echo "   3. Ubuntu: sudo apt install mongodb"
        echo "   4. Use Docker: docker run -d -p 27017:27017 --name mongo mongo:latest"
        exit 1
    fi
fi

# Wait a moment for MongoDB to fully start
sleep 2

# Test the connection
echo "🧪 Testing database connection..."
node test-db.js

echo ""
echo "🎯 Next steps:"
echo "1. Start your backend server: npm run dev"
echo "2. Start your frontend: npm start"