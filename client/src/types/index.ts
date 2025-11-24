export interface User {
  _id?: string;
  id: string;
  name: string;
  email?: string;
}

// Update the Room interface to match backend structure
export interface Room {
  _id: string;
  name: string;
  description?: string;
  code: string;
  createdBy: string;
  members: Array<{
    user: string | User; // Can be either user ID string or populated user object
    role: 'admin' | 'member';
    joinedAt: Date;
  }>;
  totalExpenses: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Keep the old interface for backward compatibility if needed
export interface LocalRoom {
  id: string;
  code: string;
  name: string;
  participants: User[];
  createdBy: string;
  createdAt: Date;
}

export interface Transaction {
  _id: string;
  room: string;
  description: string;
  amount: number;
  currency?: string;
  paidBy: {
    _id: string;
    name: string;
    email?: string;
  };
  participants: Array<{
    user: {
      _id: string;
      name: string;
      email?: string;
    };
    name: string;
    amount: number;
  }>;
  category?: string;
  notes?: string;
  createdBy: {
    _id: string;
    name: string;
    email?: string;
  };
  isDeleted?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Balance {
  userId: string;
  userName: string;
  balance: number;
  owes: Array<{
    userId: string;
    userName: string;
    amount: number;
  }>;
  owedBy: Array<{
    userId: string;
    userName: string;
    amount: number;
  }>;
}
