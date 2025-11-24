// Utility function to handle logout
export const logout = () => {
  console.log('🚪 Logging out user');
  localStorage.removeItem('user');
  localStorage.removeItem('token');
  localStorage.removeItem('rooms');
  // Clear all transaction data
  Object.keys(localStorage).forEach(key => {
    if (key.startsWith('transactions_')) {
      localStorage.removeItem(key);
    }
  });
  console.log('✅ All user data cleared from localStorage');
};

// Utility function to check if user is authenticated
export const isAuthenticated = () => {
  const token = localStorage.getItem('token');
  const user = localStorage.getItem('user');
  return !!(token && user);
};

// Utility function to get auth headers
export const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  if (!token) {
    throw new Error('No authentication token found');
  }
  return {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  };
};

// Debug utility to check authentication status
export const debugAuth = () => {
  console.log('🔍 === Authentication Debug ===');
  
  const token = localStorage.getItem('token');
  const user = localStorage.getItem('user');
  
  console.log('📱 LocalStorage Contents:');
  console.log('  Token:', token ? `${token.substring(0, 20)}...` : 'Missing');
  console.log('  User:', user ? JSON.parse(user) : 'Missing');
  
  if (token) {
    try {
      // Basic JWT decode (without verification)
      const base64Payload = token.split('.')[1];
      const payload = JSON.parse(atob(base64Payload));
      console.log('🎫 Token Payload:');
      console.log('  User ID:', payload.id || payload.userId);
      console.log('  Expires:', new Date(payload.exp * 1000));
      console.log('  Is Expired:', Date.now() >= payload.exp * 1000);
    } catch (error) {
      console.error('❌ Failed to decode token:', error);
    }
  }
  
  console.log('🌐 Environment:');
  console.log('  Backend URL:', import.meta.env.VITE_BACKEND_URL || 'http://localhost:5050');
  
  console.log('=========================');
};

// Test authentication with backend
export const testAuth = async () => {
  const token = localStorage.getItem('token');
  const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5050';
  
  if (!token) {
    console.error('❌ No token found for auth test');
    return;
  }
  
  try {
    console.log('🧪 Testing authentication with backend...');
    const response = await fetch(`${BACKEND_URL}/api/auth/me`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
    
    console.log('📊 Auth test response:', {
      status: response.status,
      statusText: response.statusText,
    });
    
    if (response.ok) {
      const data = await response.json();
      console.log('✅ Auth test successful:', data.user);
      return true;
    } else {
      const error = await response.json();
      console.error('❌ Auth test failed:', error);
      return false;
    }
  } catch (error) {
    console.error('❌ Auth test error:', error);
    return false;
  }
};