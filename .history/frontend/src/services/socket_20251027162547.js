/**
 * FILE PATH: frontend/src/services/socket.js
 * * Socket.IO client configuration and singleton management.
 * Handles authentication for WebSocket connection.
 */

import { io } from 'socket.io-client';

// Define the API URL for the WebSocket connection
const SOCKET_URL = process.env.REACT_APP_API_URL || 'http://localhost:5001';

// Private variable to hold the single Socket.IO instance
let socket = null;

/**
 * Initializes and returns the Socket.IO client instance.
 * Ensures only one connection is created (singleton pattern).
 * Attaches the auth token to the connection handshake.
 * * @returns {Socket} The Socket.IO client instance.
 */
export const initializeSocket = () => {
    // Return existing instance if already initialized
    if (socket) {
        // Ensure reconnection if the socket was explicitly closed
        if (socket.disconnected) {
            socket.connect();
        }
        return socket;
    }

    const token = localStorage.getItem('token');
    
    // Create the new socket instance
    socket = io(SOCKET_URL, {
        path: '/socket.io', // Standard path
        // Pass the JWT token for authentication on connection (used by backend)
        auth: {
            token: token,
        },
        // Enable automatic reconnection
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
    });

    // Logging for debugging
    socket.on('connect', () => {
        console.log('⚡️ Socket connected. ID:', socket.id);
    });

    socket.on('disconnect', (reason) => {
        console.log('🔌 Socket disconnected. Reason:', reason);
    });
    
    socket.on('connect_error', (err) => {
        console.error('❌ Socket connection error:', err.message);
    });
    
    // Handle auth failure (e.g., expired token)
    socket.on('auth_error', (data) => {
        console.error('❌ Socket Authentication Error:', data.message);
        // Optional: Implement logic to log out user or refresh token here
    });

    return socket;
};

/**
 * Returns the initialized socket instance.
 * @returns {Socket | null} The socket instance or null if not initialized.
 */
export const getSocket = () => {
    // Ensure initialization happens on first call if not done manually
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
        socket = null; // Clear reference
    }
};

// Initialize the socket automatically when the service file is imported
initializeSocket();