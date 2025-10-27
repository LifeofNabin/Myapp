// server.js
import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import fileUpload from 'express-fileupload';
import { createServer } from 'http';
import { Server } from 'socket.io';
import connectDB from './config/database.js';
import passport from './config/passport.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import helmet from 'helmet'; // optional security headers

// Initialize express app
const app = express();
const httpServer = createServer(app);

// --- CORS CONFIG ---
const corsOptions = {
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  credentials: true, // required for cookies/headers
  allowedHeaders: ['Content-Type', 'Authorization'],
};
app.use(cors(corsOptions));
app.options('*', cors(corsOptions)); // handle preflight requests

// --- Security headers ---
app.use(helmet());

// --- Middleware ---
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  fileUpload({
    limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024 }, // 10MB
    abortOnLimit: true,
    createParentPath: true,
  })
);

// Initialize Passport
app.use(passport.initialize());

// Connect to MongoDB
connectDB();

// --- Socket.IO ---
const io = new Server(httpServer, { cors: corsOptions });
app.set('io', io); // make io accessible in routes

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('join-room', (roomId) => {
    socket.join(roomId);
    console.log(`Socket ${socket.id} joined room ${roomId}`);
  });

  socket.on('leave-room', (roomId) => {
    socket.leave(roomId);
    console.log(`Socket ${socket.id} left room ${roomId}`);
  });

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

  socket.on('teacher-message', (data) => {
    io.to(data.roomId).emit('notification', {
      message: data.message,
      from: 'teacher',
      timestamp: new Date(),
    });
  });

  socket.on('typing', (data) => {
    socket.to(data.roomId).emit('user-typing', {
      userId: data.userId,
      userName: data.userName,
    });
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// --- Routes ---
import authRoutes from './routes/auth.js';
import roomsRoutes from './routes/rooms.js';
import routinesRoutes from './routes/routines.js';
import interactionsRoutes from './routes/interactions.js';
import aiRoutes from './routes/ai.js';

app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomsRoutes);
app.use('/api/selfstudy', routinesRoutes);
app.use('/api/interactions', interactionsRoutes);
app.use('/api/ai', aiRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error handling
app.use(notFound);
app.use(errorHandler);

// --- Start server ---
const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('Unhandled Rejection:', err);
  httpServer.close(() => process.exit(1));
});
