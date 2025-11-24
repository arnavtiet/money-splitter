@echo off
echo 🚀 Starting MongoDB for Money Splitter App
echo =========================================

echo 🔍 Checking if MongoDB is already running...
netstat -an | findstr "27017" >nul
if %errorlevel% == 0 (
    echo ✅ MongoDB is already running on port 27017
    goto :test_connection
)

echo 📡 Starting MongoDB service...

:: Try to start MongoDB as a Windows service first
net start MongoDB >nul 2>&1
if %errorlevel% == 0 (
    echo ✅ MongoDB Windows service started successfully
    goto :test_connection
)

:: If service doesn't exist, try to start MongoDB manually
echo 🔄 Trying to start MongoDB manually...
echo 💡 Make sure MongoDB is installed and mongod.exe is in your PATH

:: Create data directory if it doesn't exist
if not exist "C:\data\db" (
    echo 📁 Creating MongoDB data directory...
    mkdir "C:\data\db"
)

:: Start MongoDB manually (this will keep the window open)
echo 🚀 Starting MongoDB server...
echo 📝 Note: This window will stay open while MongoDB is running
echo 🛑 To stop MongoDB, close this window or press Ctrl+C
start "MongoDB Server" mongod --dbpath "C:\data\db"

timeout /t 3 /nobreak >nul

:test_connection
echo 🧪 Testing database connection...
node test-db.js

echo.
echo 🎯 Next steps:
echo 1. Keep this MongoDB window open
echo 2. Start your backend server: npm run dev
echo 3. Start your frontend: npm start
echo.
pause