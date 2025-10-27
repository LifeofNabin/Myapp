// backend/server.js

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fileUpload from 'express-fileupload';
import { createServer } from 'http';
import { Server } from 'socket.io';
import helmet from 'helmet';

// Config imports
import { connectDB } from './config/database.js';
import passport from './config/passport.js';

// Middleware imports
import { errorHandler } from './middleware/errorHandler.js';

// Route imports
import authRoutes from './routes/auth.js';
import roomsRoutes from './routes/rooms.js';
import routinesRoutes from './routes/routines.js';
import interactionsRoutes from './routes/interactions.js';
import aiRoutes from './routes/ai.js';

// Initialize express app
const app = express();
const httpServer = createServer(app);

// CORS configuration
const corsOptions = {
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// Security headers
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// File upload middleware
app.use(
  fileUpload({
    limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024 },
    abortOnLimit: true,
    createParentPath: true,
  })
);

// Passport initialization
app.use(passport.initialize());

// Connect to MongoDB
connectDB();

// Socket.IO setup
const io = new Server(httpServer, { 
  cors: corsOptions,
  transports: ['websocket', 'polling']
});

app.set('io', io);

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('✅ Client connected:', socket.id);

  // Join room
  socket.on('join-room', (roomId) => {
    socket.join(roomId);
    console.log(`Socket ${socket.id} joined room ${roomId}`);
  });

  // Leave room
  socket.on('leave-room', (roomId) => {
    socket.leave(roomId);
    console.log(`Socket ${socket.id} left room ${roomId}`);
  });

  // Webcam metrics update
  socket.on('webcam-metrics', (data) => {
    if (data.roomId) {
      socket.to(data.roomId).emit('student-webcam-update', {
        sessionId: data.sessionId,
        studentId: data.studentId,
        metrics: data.metrics,
        timestamp: new Date(),
      });
    }
  });

  // Student absence alert
  socket.on('student-absent', (data) => {
    if (data.roomId) {
      socket.to(data.roomId).emit('student-absence-alert', {
        studentId: data.studentId,
        studentName: data.studentName,
        duration: data.duration,
        timestamp: new Date(),
      });
    }
  });

  // Student interaction (highlights, page changes)
  socket.on('student-interaction', (data) => {
    if (data.roomId) {
      socket.to(data.roomId).emit('interaction-update', {
        sessionId: data.sessionId,
        studentId: data.studentId,
        type: data.type,
        data: data.data,
        timestamp: new Date(),
      });
    }
  });

  // Teacher message broadcast
  socket.on('teacher-message', (data) => {
    io.to(data.roomId).emit('notification', {
      message: data.message,
      from: 'teacher',
      timestamp: new Date(),
    });
  });

  // Typing indicator
  socket.on('typing', (data) => {
    socket.to(data.roomId).emit('user-typing', {
      userId: data.userId,
      userName: data.userName,
    });
  });

  // Disconnect
  socket.on('disconnect', () => {
    console.log('❌ Client disconnected:', socket.id);
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomsRoutes);
app.use('/api/selfstudy', routinesRoutes);
app.use('/api/interactions', interactionsRoutes);
app.use('/api/ai', aiRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({ 
    message: 'StudyPulse API',
    version: '1.0.0',
    status: 'running'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ 
    message: 'Route not found',
    path: req.originalUrl 
  });
});

// Error handling middleware (must be last)
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 8080;
httpServer.listen(PORT, () => {
  console.log('🚀 Server running on port', PORT);
  console.log('🌍 Environment:', process.env.NODE_ENV || 'development');
  console.log('📡 Frontend URL:', process.env.FRONTEND_URL || 'http://localhost:3000');
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('❌ Unhandled Rejection:', err);
  httpServer.close(() => process.exit(1));
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('❌ Uncaught Exception:', err);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('⚠️  SIGTERM received, shutting down gracefully...');
  httpServer.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});