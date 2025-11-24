import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { useSocket } from '../contexts/SocketContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ArrowLeft, Plus, Users, Copy, Check } from 'lucide-react';
import { toast } from 'sonner';
import { User, Room, Transaction, Balance } from '@/types';
import TransactionList from '@/components/TransactionList';
import BalanceSummary from '@/components/BalanceSummary';
import { debugAuth, testAuth } from '@/utils/auth';

const RoomPage = () => {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { socket, isConnected } = useSocket();
  const [user, setUser] = useState<User | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [copied, setCopied] = useState(false);
  const [isAddTransactionOpen, setIsAddTransactionOpen] = useState(false);
  const [transactionAmount, setTransactionAmount] = useState('');
  const [transactionDescription, setTransactionDescription] = useState('');
  
  const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5050';  useEffect(() => {
    // Debug: Check localStorage contents
    console.log('🔍 Checking localStorage contents:');
    console.log('Token:', localStorage.getItem('token') ? 'Present' : 'Missing');
    console.log('User:', localStorage.getItem('user') ? 'Present' : 'Missing');
    
    // Run debug utility
    debugAuth();
    
    const storedUser = localStorage.getItem('user');
    if (!storedUser) {
      console.warn('❌ No user found in localStorage, redirecting to auth');
      navigate('/auth');
      return;
    }
    
    const storedToken = localStorage.getItem('token');
    if (!storedToken) {
      console.warn('❌ No token found in localStorage, redirecting to auth');
      navigate('/auth');
      return;
    }
    
    // Test authentication with backend
    testAuth().then((isValid) => {
      if (!isValid) {
        console.warn('❌ Auth test failed, redirecting to auth');
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/auth');
        return;
      }
      console.log('✅ Auth test passed');
    });
    
    const parsedUser = JSON.parse(storedUser);
    setUser(parsedUser);
    console.log('✅ User loaded from localStorage:', parsedUser.name || parsedUser.email);const fetchRoomData = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          console.warn('❌ No token found for room fetch, redirecting to auth');
          navigate('/auth');
          return;
        }

        console.log('🏠 Fetching room data with token...');
        const authHeaders = {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        };
        
        const response = await axios.get(`${BACKEND_URL}/api/rooms/${roomId}`, authHeaders);
        console.log('✅ Room data fetched successfully:', response.data);
        
        const roomData = response.data.room || response.data;
        setRoom(roomData);
        
        const storedRooms = localStorage.getItem('rooms');
        if (storedRooms) {
          const rooms: Room[] = JSON.parse(storedRooms);
          const updatedRooms = rooms.map(r => r._id === roomId ? roomData : r);
          localStorage.setItem('rooms', JSON.stringify(updatedRooms));
        }
      } catch (error) {
        console.error('❌ Failed to fetch room data:', error);
        
        if (axios.isAxiosError(error)) {
          console.log('📊 Error details:', {
            status: error.response?.status,
            message: error.response?.data?.message,
            url: error.config?.url
          });

          if (error.response?.status === 401) {
            console.warn('🚫 401 Unauthorized - Token expired or invalid');
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            toast.error('Session expired. Please login again.');
            navigate('/auth');
            return;
          }

          if (error.response?.status === 403) {
            console.warn('🚫 403 Forbidden - Access denied');
            toast.error('Access denied to this room.');
            navigate('/dashboard');
            return;
          }

          if (error.response?.status === 404) {
            console.warn('🚫 404 Not Found - Room does not exist');
            toast.error('Room not found.');
            navigate('/dashboard');
            return;
          }
        }
        
        // Fallback to localStorage for other errors
        const storedRooms = localStorage.getItem('rooms');
        if (storedRooms) {
          const rooms: Room[] = JSON.parse(storedRooms);
          const currentRoom = rooms.find(r => r._id === roomId);
          if (currentRoom) {
            console.log('📦 Using cached room data');
            setRoom(currentRoom);
          } else {
            toast.error('Room not found in cache');
            navigate('/dashboard');
            return;
          }
        } else {
          toast.error('Unable to load room data');
          navigate('/dashboard');
        }
      }
    };

    const fetchTransactions = async () => {
      try {
        const token = localStorage.getItem('token');
        const authHeaders = {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        };
        
        const response = await axios.get(`${BACKEND_URL}/api/transactions/${roomId}`, authHeaders);
        const fetchedTransactions = response.data.transactions || [];
        setTransactions(fetchedTransactions);
      } catch (error) {
        console.error('Failed to fetch transactions:', error);
        
        if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
          console.warn('Authentication failed, redirecting to login');
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          navigate('/auth');
          return;
        }
        
        const storedTransactions = localStorage.getItem(`transactions_${roomId}`);
        if (storedTransactions) {
          const roomTransactions = JSON.parse(storedTransactions);
          setTransactions(roomTransactions);
        }
      }
    };

    if (roomId) {
      fetchRoomData();
      fetchTransactions();
    }
  }, [roomId, navigate, BACKEND_URL]);

  useEffect(() => {
    if (!socket || !roomId) return;

    console.log('🔌 Setting up Socket.IO listeners for room:', roomId);

    socket.emit('join-room', roomId);

    socket.on('transaction-added', (newTransaction) => {
      console.log('💰 New transaction received via socket:', newTransaction);
      setTransactions(prev => {
        const exists = prev.some(tx => tx._id === newTransaction._id);
        if (!exists) {
          const updated = [...prev, newTransaction];
          localStorage.setItem(`transactions_${roomId}`, JSON.stringify(updated));
          return updated;
        }
        return prev;
      });
      toast.success(`New expense added: ${newTransaction.description}`);
    });

    socket.on('member-joined', (data) => {
      console.log('👤 New member joined room:', data);
      setRoom(prev => {
        if (prev && data.room) {
          const updatedRoom = { ...prev, members: data.room.members };
          const storedRooms = localStorage.getItem('rooms');
          if (storedRooms) {
            const rooms: Room[] = JSON.parse(storedRooms);
            const updatedRooms = rooms.map(r => r._id === roomId ? updatedRoom : r);
            localStorage.setItem('rooms', JSON.stringify(updatedRooms));
          }
          return updatedRoom;
        }
        return prev;
      });
      if (data.newMember) {
        toast.success(`${data.newMember.name} joined the room`);
      }
    });

    socket.on('room-updated', (updatedRoom) => {
      console.log('🏠 Room updated via socket:', updatedRoom);
      setRoom(updatedRoom);
    });

    socket.on('balances-updated', (newBalances) => {
      console.log('⚖️ Balances updated via socket:', newBalances);
      setBalances(newBalances);
    });

    return () => {
      console.log('🔌 Cleaning up Socket.IO listeners');
      socket.emit('leave-room', roomId);
      socket.off('transaction-added');
      socket.off('member-joined');
      socket.off('room-updated');
      socket.off('balances-updated');
    };
  }, [socket, roomId]);

  const calculateBalances = useCallback((txns: Transaction[]) => {
    if (!room) return;

    const balanceMap = new Map<string, { spent: number; paid: number }>();
    
    room.members.forEach(member => {
      const userId = typeof member.user === 'object' ? member.user._id : member.user;
      if (userId) {
        balanceMap.set(userId, { spent: 0, paid: 0 });
      }
    });

    txns.forEach(txn => {
      const payerId = txn.paidBy._id;
      const payerBalance = balanceMap.get(payerId);
      if (payerBalance) {
        payerBalance.paid += txn.amount;
      }

      txn.participants.forEach(participant => {
        const participantId = participant.user._id;
        const participantBalance = balanceMap.get(participantId);
        if (participantBalance) {
          participantBalance.spent += participant.amount;
        }
      });
    });

    const finalBalances: Balance[] = [];
    
    room.members.forEach(member => {
      const userId = typeof member.user === 'object' ? member.user._id : member.user;
      const userName = typeof member.user === 'object' 
        ? member.user.name || member.user.email || 'Unknown User'
        : member.user || 'Unknown User';
      
      if (userId) {
        const balance = balanceMap.get(userId);
        if (balance) {
          const netBalance = balance.paid - balance.spent;
          
          finalBalances.push({
            userId: userId,
            userName: userName,
            balance: netBalance,
            owes: [],
            owedBy: [],
          });
        }
      }
    });

    const debtors = finalBalances.filter(b => b.balance < 0);
    const creditors = finalBalances.filter(b => b.balance > 0);

    debtors.forEach(debtor => {
      let remaining = Math.abs(debtor.balance);
      
      creditors.forEach(creditor => {
        if (remaining > 0 && creditor.balance > 0) {
          const amount = Math.min(remaining, creditor.balance);
          
          debtor.owes.push({
            userId: creditor.userId,
            userName: creditor.userName,
            amount,
          });

          creditor.owedBy.push({
            userId: debtor.userId,
            userName: debtor.userName,
            amount,
          });

          remaining -= amount;
          creditor.balance -= amount;
        }
      });
    });

    setBalances(finalBalances);
  }, [room]);

  useEffect(() => {
    if (room && transactions.length >= 0) {
      calculateBalances(transactions);
    }
  }, [room, transactions, calculateBalances]);

  const handleCopyCode = () => {
    if (room) {
      navigator.clipboard.writeText(room.code);
      setCopied(true);
      toast.success('Room code copied!');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleAddTransaction = async () => {
    if (!room || !user) return;

    if (!transactionAmount || parseFloat(transactionAmount) <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }

    if (!transactionDescription.trim()) {
      toast.error('Please enter a description');
      return;
    }

    const allMemberIds = room.members.map(member => 
      typeof member.user === 'object' ? member.user._id : member.user
    ).filter(id => id);

    try {
      const token = localStorage.getItem('token');
      const authHeaders = {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      };

      const response = await axios.post(
        `${BACKEND_URL}/api/transactions/${room._id}`,
        {
          amount: parseFloat(transactionAmount),
          description: transactionDescription,
          participants: allMemberIds,
        },
        authHeaders
      );

      const newTransaction = response.data.transaction;
      const updatedTransactions = [...transactions, newTransaction];
      setTransactions(updatedTransactions);
      localStorage.setItem(`transactions_${roomId}`, JSON.stringify(updatedTransactions));
      
      toast.success('Transaction added successfully!');
      
      setTransactionAmount('');
      setTransactionDescription('');
      setIsAddTransactionOpen(false);
    } catch (error) {
      console.error('Failed to add transaction:', error);
      
      if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
        console.warn('Authentication failed, redirecting to login');
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/auth');
        return;
      }
      
      const errorMessage = axios.isAxiosError(error) 
        ? error.response?.data?.message || 'Failed to add transaction'
        : 'Failed to add transaction';
      
      toast.error(errorMessage);
    }
  };

  if (!room || !user) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-secondary/5">
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard')}>
                <ArrowLeft className="w-4 h-4" />
              </Button>
              <div>
                <h1 className="text-xl font-bold">{room.name}</h1>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span className="font-mono">{room.code}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleCopyCode}
                    className="h-6 px-2"
                  >
                    {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  </Button>
                </div>
              </div>
            </div>

            <Dialog open={isAddTransactionOpen} onOpenChange={setIsAddTransactionOpen}>
              <DialogTrigger asChild>
                <Button variant="hero">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Expense
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add New Expense</DialogTitle>
                  <DialogDescription>
                    Record a new transaction. The expense will be automatically split equally among all room members.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="amount">Amount</Label>
                    <Input
                      id="amount"
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={transactionAmount}
                      onChange={(e) => setTransactionAmount(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description">Description</Label>
                    <Input
                      id="description"
                      placeholder="Dinner, groceries, etc."
                      value={transactionDescription}
                      onChange={(e) => setTransactionDescription(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Split Among</Label>
                    <div className="text-sm text-muted-foreground mb-2">
                      This expense will be split equally among all {room?.members?.length || 0} room members:
                    </div>
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {room?.members?.map((member) => {
                        const userName = typeof member.user === 'object' 
                          ? member.user.name || member.user.email || 'Unknown User'
                          : member.user || 'Unknown User';
                        
                        return (
                          <div key={typeof member.user === 'object' ? member.user._id : member.user} 
                               className="text-sm text-muted-foreground flex items-center gap-2">
                            <span>•</span>
                            <span>{userName}</span>
                          </div>
                        );
                      }) || []}
                    </div>
                  </div>
                  <Button onClick={handleAddTransaction} className="w-full">
                    Add Transaction
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Recent Transactions</CardTitle>
                <CardDescription>
                  All expenses recorded in this room
                </CardDescription>
              </CardHeader>
              <CardContent>
                <TransactionList transactions={transactions} currentUser={user} />
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  Members ({room.members.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {room.members.map((member) => (
                    <div
                      key={typeof member.user === 'object' ? member.user._id : member.user}
                      className="flex items-center gap-3 p-2 rounded-lg hover:bg-accent/50 transition-colors"
                    >
                      <div className="w-10 h-10 rounded-full bg-gradient-to-r from-primary to-accent flex items-center justify-center text-white font-semibold">
                        {(typeof member.user === 'object' 
                          ? member.user.name?.charAt(0) || member.user.email?.charAt(0) || 'U'
                          : String(member.user || 'U').charAt(0)
                        ).toUpperCase()}
                      </div>
                      <div>
                        <span className="font-medium">
                          {typeof member.user === 'object' 
                            ? member.user.name || member.user.email || 'Unknown User'
                            : member.user || 'Unknown User'
                          }
                        </span>
                        <div className="text-xs text-muted-foreground capitalize">
                          {member.role}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <BalanceSummary balances={balances} />
          </div>
        </div>
      </main>
    </div>
  );
};

export default RoomPage;
