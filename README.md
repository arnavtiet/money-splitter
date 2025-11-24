# Splitwise Backend

A Node.js backend server with Socket.IO for a real-time money-splitting web application.

## Features

- **User Authentication**: JWT-based login/signup system
- **Room Management**: Create and join rooms with unique codes
- **Transaction Tracking**: Add, edit, and delete shared expenses
- **Real-time Updates**: Socket.IO for live transaction and user updates
- **Balance Calculation**: Automatic split calculations and settlement suggestions
- **RESTful API**: Clean API endpoints for frontend integration

## Tech Stack

- **Node.js** with Express.js
- **Socket.IO** for real-time communication
- **JWT** for authentication
- **bcryptjs** for password hashing
- **ES6+ modules** with modern JavaScript
- **dotenv** for environment configuration

## Project Structure

```
splitwise-backend/
├── server.js              # Main server file
├── package.json           # Dependencies and scripts
├── .env                   # Environment variables
├── routes/
│   ├── auth.js            # Authentication endpoints
│   ├── rooms.js           # Room management endpoints
│   └── transactions.js    # Transaction endpoints
└── socket/
    └── socketHandlers.js  # Socket.IO event handlers
```

## Installation

1. **Clone and navigate to the project:**
   ```bash
   cd d:\codes\projects\ongoing\splitwise-backend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   - Copy the `.env` file and update values as needed
   - Change `JWT_SECRET` to a secure random string
   - Update `FRONTEND_URL` and `SOCKET_CORS_ORIGIN` to match your frontend URL

4. **Start the server:**
   ```bash
   # Development (with nodemon)
   npm run dev
   
   # Production
   npm start
   ```

The server will start on port 5000 (or the port specified in `.env`).

## API Endpoints

### Authentication
- `POST /api/auth/signup` - Create new user account
- `POST /api/auth/login` - Authenticate user
- `GET /api/auth/me` - Get current user profile (requires auth)

### Rooms
- `POST /api/rooms/create` - Create a new room
- `POST /api/rooms/join` - Join room with code
- `GET /api/rooms` - Get user's rooms
- `GET /api/rooms/:roomId` - Get room details
- `POST /api/rooms/:roomId/add-user` - Add user by email (admin only)

### Transactions
- `POST /api/transactions/:roomId` - Add new transaction
- `GET /api/transactions/:roomId` - Get room transactions and balances
- `PUT /api/transactions/:roomId/:transactionId` - Update transaction
- `DELETE /api/transactions/:roomId/:transactionId` - Delete transaction

### Health Check
- `GET /api/health` - Server status check

## Socket.IO Events

### Client to Server
- `joinRoom` - Join room for real-time updates
- `leaveRoom` - Leave room
- `getRoomState` - Request current room state
- `typing` - Notify typing (for future chat)
- `stopTyping` - Stop typing notification

### Server to Client
- `roomJoined` - Successful room join
- `roomLeft` - Left room confirmation
- `userOnline` - User came online
- `userOffline` - User went offline
- `transactionAdded` - New transaction added
- `transactionUpdated` - Transaction modified
- `transactionDeleted` - Transaction removed
- `userJoined` - New user joined room
- `userAdded` - User added by admin
- `roomState` - Current room state
- `error` - Error messages

## Data Models

### User
```javascript
{
  id: "uuid",
  email: "user@example.com",
  name: "User Name",
  password: "hashed_password",
  createdAt: "2024-01-01T00:00:00.000Z",
  rooms: ["roomId1", "roomId2"]
}
```

### Room
```javascript
{
  id: "uuid",
  code: "ABC123",
  name: "Room Name",
  description: "Optional description",
  createdBy: "userId",
  createdAt: "2024-01-01T00:00:00.000Z",
  members: [
    {
      userId: "uuid",
      name: "User Name",
      email: "user@example.com",
      joinedAt: "2024-01-01T00:00:00.000Z",
      role: "admin" | "member"
    }
  ],
  transactions: [...],
  totalExpenses: 0
}
```

### Transaction
```javascript
{
  id: "uuid",
  description: "Dinner at restaurant",
  amount: 120.50,
  paidBy: {
    userId: "uuid",
    name: "User Name"
  },
  split: [
    {
      userId: "uuid",
      name: "User Name",
      amount: 40.17
    }
  ],
  participants: [...],
  createdBy: "userId",
  createdAt: "2024-01-01T00:00:00.000Z"
}
```

## Frontend Integration

### Authentication
```javascript
// Login
const response = await fetch('/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password })
});
const { token, user } = await response.json();

// Use token in subsequent requests
const headers = {
  'Authorization': `Bearer ${token}`,
  'Content-Type': 'application/json'
};
```

### Socket.IO Connection
```javascript
import io from 'socket.io-client';

const socket = io('http://localhost:5000');

// Join room for real-time updates
socket.emit('joinRoom', { roomId, userId });

// Listen for transaction updates
socket.on('transactionAdded', (data) => {
  // Update UI with new transaction
  console.log('New transaction:', data.transaction);
  console.log('Updated balances:', data.balances);
});
```

## Database Integration

The current implementation uses in-memory storage (Maps) for development. To integrate with a database:

### MongoDB Integration
1. Install mongoose: `npm install mongoose`
2. Create models in `models/` directory
3. Replace Map storage with database operations
4. Update connection string in `.env`

### PostgreSQL Integration
1. Install pg or prisma: `npm install pg` or `npm install prisma`
2. Create database schema
3. Replace Map storage with SQL queries
4. Update connection string in `.env`

### Key Areas to Update
- Replace `users` Map in `routes/auth.js`
- Replace `rooms` and `roomCodes` Maps in `routes/rooms.js`
- Update transaction storage in `routes/transactions.js`
- Add proper data validation and sanitization
- Implement connection pooling and error handling

## Security Considerations

- JWT secrets should be cryptographically secure
- Implement rate limiting (already included)
- Use HTTPS in production
- Validate and sanitize all inputs
- Implement proper error handling
- Consider implementing refresh tokens
- Add request logging and monitoring

## Testing

To test the API endpoints:

1. **Start the server:** `npm run dev`
2. **Health check:** `GET http://localhost:5000/api/health`
3. **Create user:** `POST http://localhost:5000/api/auth/signup`
4. **Login:** `POST http://localhost:5000/api/auth/login`
5. **Create room:** `POST http://localhost:5000/api/rooms/create` (with auth token)

## Future Enhancements

- File upload for receipts
- Currency conversion
- Expense categories
- Email notifications
- Mobile app support
- Advanced splitting options (percentage, exact amounts)
- Recurring transactions
- Export functionality (PDF, CSV)
- Chat functionality in rooms

## License

ISC License - See package.json for details.