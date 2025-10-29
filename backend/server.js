/**
 * FILE PATH: backend/server.js
 * ✅ CORRECTED: Added the analytics router to resolve "Route not found" errors.
 */
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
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
import sessionsRoutes from './routes/sessions.js';
import interactionsRoutes from './routes/interactions.js';
import aiRoutes from './routes/ai.js';
import analyticsRoutes from './routes/analytics.js'; // ⭐️ 1. IMPORT the analytics router

// Socket.IO Import
import initializeSocketIO from './socket/index.js';

// ======================= INITIALIZATION =======================
const app = express();
const httpServer = createServer(app);

// ======================= CORS =======================
const corsOptions = {
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization'],
};
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// ======================= SECURITY =======================
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// ======================= BODY & FILE PARSING =======================
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ======================= PASSPORT =======================
app.use(passport.initialize());

// ======================= CONNECT DATABASE =======================
connectDB();
app.use('/uploads', express.static('uploads'));
// ======================= SOCKET.IO SETUP =======================
const io = initializeSocketIO(httpServer, app);
console.log('✅ Socket.IO server initialized.');


// ======================= ROUTES =======================
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomsRoutes);
app.use('/api/routines', routinesRoutes);
app.use('/api/sessions', sessionsRoutes);
app.use('/api/interactions', interactionsRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/analytics', analyticsRoutes); // ⭐️ 2. MOUNT the router at the correct base path

// ======================= HEALTH CHECK & ROOT =======================
app.get('/health', (req,res) => res.json({ status:'ok' }));
app.get('/', (req,res) => res.json({ message:'StudyPulse API is running', status:'ready' }));

// ======================= 404 CATCH =======================
app.use((req,res) => res.status(404).json({ message:'Route not found', path:req.originalUrl }));

// ======================= ERROR HANDLER =======================
app.use(errorHandler);

// ======================= START SERVER =======================
const PORT = parseInt(process.env.PORT) || 5001;
httpServer.listen(PORT, () => console.log(`🚀 StudyPulse Server listening on port ${PORT}`));