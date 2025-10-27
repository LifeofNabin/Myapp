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

const app = express();
const httpServer = createServer(app);

// ✅ CORS configuration
const corsOptions = {
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// ✅ Security middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// ✅ Body & file parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(
  fileUpload({
    limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024 },
    abortOnLimit: true,
    createParentPath: true,
  })
);

// ✅ Initialize passport
app.use(passport.initialize());

// ✅ Connect MongoDB
connectDB();

// ✅ Socket.IO setup
const io = new Server(httpServer, {
  cors: corsOptions,
  transports: ['websocket', 'polling'],
});

app.set('io', io);

// ✅ Socket.IO events
io.on('connection', (socket) => {
  console.log('✅ Client connected:', socket.id);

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
    console.log('❌ Client disconnected:', socket.id);
  });
});

// ✅ API Routes
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomsRoutes);
app.use('/api/selfstudy', routinesRoutes);
app.use('/api/interactions', interactionsRoutes);
app.use('/api/ai', aiRoutes);

// ✅ Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  });
});

// ✅ Root
app.get('/', (req, res) => {
  res.json({
    message: 'StudyPulse API',
    version: '1.0.0',
    status: 'running',
  });
});

// ✅ 404 handler
app.use((req, res) => {
  res.status(404).json({
    message: 'Route not found',
    path: req.originalUrl,
  });
});

// ✅ Error handling middleware
app.use(errorHandler);

// ✅ Port setup (auto fallback)
const DEFAULT_PORT = parseInt(process.env.PORT) || 5000;
let currentPort = DEFAULT_PORT;

function startServer(port) {
  httpServer
    .listen(port, () => {
      console.log(`🚀 Server running on port ${port}`);
      console.log('🌍 Environment:', process.env.NODE_ENV || 'development');
      console.log('📡 Frontend URL:', process.env.FRONTEND_URL || 'http://localhost:3000');
    })
    .on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.warn(`⚠️  Port ${port} in use. Trying ${port + 1}...`);
        startServer(port + 1);
      } else {
        console.error('❌ Server error:', err);
        process.exit(1);
      }
    });
}

startServer(currentPort);

// ✅ Unhandled errors
process.on('unhandledRejection', (err) => {
  console.error('❌ Unhandled Rejection:', err);
  httpServer.close(() => process.exit(1));
});

process.on('uncaughtException', (err) => {
  console.error('❌ Uncaught Exception:', err);
  process.exit(1);
});

process.on('SIGTERM', () => {
  console.log('⚠️  SIGTERM received, shutting down gracefully...');
  httpServer.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});
