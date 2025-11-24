import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DollarSign, Plus, LogOut, Users } from 'lucide-react';
import { toast } from 'sonner';
import { User, Room } from '@/types';

const Dashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [roomCode, setRoomCode] = useState('');
  const [roomName, setRoomName] = useState('');
  const [rooms, setRooms] = useState<Room[]>([]);

  // Get backend URL from environment
  const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5050';

  // Utility function to get auth headers
  const getAuthHeaders = () => {
    const token = localStorage.getItem('token');
    return {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    };
  };
  useEffect(() => {
    // Check if user is logged in
    const token = localStorage.getItem('token');
    
    if (!token) {
      navigate('/auth');
      return;
    }

    // Fetch user profile and rooms from backend
    const fetchUserData = async () => {
      try {        // Fetch user profile
        const userResponse = await axios.get(`${BACKEND_URL}/api/auth/me`, getAuthHeaders());
        setUser(userResponse.data.user);
        localStorage.setItem('user', JSON.stringify(userResponse.data.user));

        // Fetch user's rooms
        const roomsResponse = await axios.get(`${BACKEND_URL}/api/rooms`, getAuthHeaders());
        setRooms(roomsResponse.data.rooms || []);
        localStorage.setItem('rooms', JSON.stringify(roomsResponse.data.rooms || []));
      } catch (error) {
        console.error('Failed to fetch user data:', error);
        
        if (error.response?.status === 401) {
          // Token is invalid or expired
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          localStorage.removeItem('rooms');
          toast.error('Session expired. Please login again.');
          navigate('/auth');
        } else {
          // Fallback to stored user data
          const storedUser = localStorage.getItem('user');
          if (storedUser) {
            setUser(JSON.parse(storedUser));
          } else {
            navigate('/auth');
          }
          
          // Fallback to stored rooms
          const storedRooms = localStorage.getItem('rooms');
          if (storedRooms) {
            setRooms(JSON.parse(storedRooms));
          }
          
          toast.error('Failed to sync with server. Using cached data.');
        }
      }
    };

    fetchUserData();
  }, [navigate]);
  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    localStorage.removeItem('rooms');
    toast.success('Logged out successfully');
    navigate('/auth');
  };
  // Create a new room using backend API
  const handleCreateRoom = async () => {
    if (!roomName.trim()) {
      toast.error('Please enter a room name');
      return;
    }

    try {      const response = await axios.post(
        `${BACKEND_URL}/api/rooms/create`,
        { name: roomName },
        getAuthHeaders()
      );

      const newRoom = response.data.room;
      const updatedRooms = [...rooms, newRoom];
      setRooms(updatedRooms);
      localStorage.setItem('rooms', JSON.stringify(updatedRooms));
      
      toast.success(`Room created! Code: ${newRoom.code}`);
      setRoomName('');
      
      // Navigate to room
      navigate(`/room/${newRoom._id}`);
    } catch (error) {
      console.error('Failed to create room:', error);
      toast.error(error.response?.data?.message || 'Failed to create room');
    }
  };
  // Join a room using backend API
  const handleJoinRoom = async () => {
    if (!roomCode.trim()) {
      toast.error('Please enter a room code');
      return;
    }

    try {      const response = await axios.post(
        `${BACKEND_URL}/api/rooms/join`,
        { roomCode: roomCode.toUpperCase() },
        getAuthHeaders()
      );

      const room = response.data.room;
      
      // Check if room already exists in local list
      const existingRoomIndex = rooms.findIndex(r => r.code === room.code);
      let updatedRooms;
      
      if (existingRoomIndex >= 0) {
        // Update existing room
        updatedRooms = [...rooms];
        updatedRooms[existingRoomIndex] = room;
      } else {
        // Add new room
        updatedRooms = [...rooms, room];
      }
      
      setRooms(updatedRooms);
      localStorage.setItem('rooms', JSON.stringify(updatedRooms));
      
      toast.success(`Joined room: ${room.name}`);
      setRoomCode('');
      
      // Navigate to room
      navigate(`/room/${room._id}`);
    } catch (error) {
      console.error('Failed to join room:', error);
      if (error.response?.status === 404) {
        toast.error('Room not found. Please check the code.');
      } else {
        toast.error(error.response?.data?.message || 'Failed to join room');
      }
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-secondary/5">
      {/* Header */}
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-primary to-accent flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold">SplitEasy</h1>
              <p className="text-xs text-muted-foreground">Welcome, {user.name}</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={handleLogout}>
            <LogOut className="w-4 h-4 mr-2" />
            Logout
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          {/* Create Room Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plus className="w-5 h-5 text-primary" />
                Create New Room
              </CardTitle>
              <CardDescription>
                Start a new room and invite friends to split expenses
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="room-name">Room Name</Label>
                <Input
                  id="room-name"
                  placeholder="Trip to Paris, Dinner, etc."
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                />
              </div>
              <Button onClick={handleCreateRoom} className="w-full" variant="hero">
                <Plus className="w-4 h-4 mr-2" />
                Create Room
              </Button>
            </CardContent>
          </Card>

          {/* Join Room Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="w-5 h-5 text-secondary" />
                Join Existing Room
              </CardTitle>
              <CardDescription>
                Enter a room code to join an existing expense group
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="room-code">Room Code</Label>
                <Input
                  id="room-code"
                  placeholder="Enter 6-character code"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value)}
                  maxLength={6}
                  className="uppercase"
                />
              </div>
              <Button onClick={handleJoinRoom} className="w-full" variant="secondary">
                <Users className="w-4 h-4 mr-2" />
                Join Room
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Rooms List */}
        <div>
          <h2 className="text-2xl font-bold mb-4">Your Rooms</h2>
          {rooms.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <DollarSign className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No rooms yet. Create or join a room to get started!</p>
              </CardContent>
            </Card>
          ) : (            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {rooms.map((room) => (
                <Card                  key={room._id}
                  className="cursor-pointer hover:shadow-lg transition-shadow"
                  onClick={() => {
                    console.log('🏠 Navigating to room:', room._id);
                    console.log('🔍 Current auth status:');
                    console.log('  Token:', localStorage.getItem('token') ? 'Present' : 'Missing');
                    console.log('  User:', localStorage.getItem('user') ? 'Present' : 'Missing');
                    navigate(`/room/${room._id}`);
                  }}
                >
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span>{room.name}</span>
                      <span className="text-sm font-mono text-muted-foreground">
                        {room.code}
                      </span>
                    </CardTitle>
                    <CardDescription>
                      {room.members.length} member{room.members.length !== 1 ? 's' : ''}
                    </CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
