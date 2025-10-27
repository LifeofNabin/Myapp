require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fileUpload = require('express-fileupload');
const { createServer } = require('http');
const { Server } = require('socket.io');
const connectDB = require('./config/database');
const passport = require('./config/passport');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const helmet = require('helmet'); // optional security headers

// Initialize express app
const app = express();
const httpServer = createServer(app);

// --- CORS CONFIG ---
const corsOptions = {
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization'],
};
app.use(cors(corsOptions));
app.options('*', cors(corsOptions)); // preflight

// --- Security headers ---
app.use(helmet());

// --- Middleware ---
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(fileUpload({
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024 }, // 10MB
  abortOnLimit: true,
  createParentPath: true,
}));

// Initialize Passport
app.use(passport.initialize());

// Connect to MongoDB
connectDB();

// --- Socket.IO ---
const io = new Server(httpServer, {
  cors: corsOptions,
});
app.set('io', io); // make io accessible in routes

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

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

  // Real-time webcam metrics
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

  // Absence alerts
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

  // Student interactions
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

  // Teacher messages
  socket.on('teacher-message', (data) => {
    io.to(data.roomId).emit('notification', {
      message: data.message,
      from: 'teacher',
      timestamp: new Date(),
    });
  });

  // Typing indicators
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
app.use('/api/auth', require('./routes/auth'));
app.use('/api/rooms', require('./routes/rooms'));
app.use('/api/selfstudy', require('./routes/routines'));
app.use('/api/interactions', require('./routes/interactions'));
app.use('/api/ai', require('./routes/ai'));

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
