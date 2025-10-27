/**
 * FILE PATH: frontend/src/services/socket.js
 * * Socket.IO client configuration and singleton management.
 * Handles authentication for WebSocket connection.
 */

import { io } from 'socket.io-client';

// ✅ FIXED: Correct socket connection URL
const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:5001';

// Private variable to hold the single Socket.IO instance
let socket = null;

/**
 * Initializes and returns the Socket.IO client instance.
 * Ensures only one connection is created (singleton pattern).
 * Attaches the auth token to the connection handshake.
 * @returns {Socket} The Socket.IO client instance.
 */
export const initializeSocket = () => {
  // Return existing instance if already initialized
  if (socket) {
    if (socket.disconnected) {
      socket.connect();
    }
    return socket;
  }

  const token = localStorage.getItem('token');

  socket = io(SOCKET_URL, {
    path: '/socket.io',
    auth: { token },
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
    transports: ['websocket', 'polling'],
  });

  // Event listeners
  socket.on('connect', () => {
    console.log('⚡️ Socket connected. ID:', socket.id);
  });

  socket.on('disconnect', (reason) => {
    console.log('🔌 Socket disconnected. Reason:', reason);
  });

  socket.on('connect_error', (err) => {
    console.error('❌ Socket connection error:', err.message);
  });

  socket.on('auth_error', (data) => {
    console.error('❌ Socket Authentication Error:', data.message);
    // Optionally trigger logout or token refresh
  });

  return socket;
};

/**
 * Returns the initialized socket instance.
 */
export const getSocket = () => {
  if (!socket) {
    return initializeSocket();
  }
  return socket;
};

/**
 * Disconnects the socket instance.
 */
export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

// Initialize the socket automatically when the service file is imported
initializeSocket();
