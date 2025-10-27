/**
 * FILE PATH: backend/server.js
 * * Main server entry point. Initializes Express, DB, Middleware, Routes, and Socket.IO.
 */
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fileUpload from 'express-fileupload';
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
import sessionsRoutes from './routes/sessions.js'; // ⭐️ ADDED: Sessions route
import interactionsRoutes from './routes/interactions.js';
import aiRoutes from './routes/ai.js';

// Socket.IO Import
import initializeSocketIO from './socket/index.js'; // ⭐️ ADDED: Socket initializer

// ======================= INITIALIZATION =======================
const app = express();
const httpServer = createServer(app);

// ======================= CORS =======================
const corsOptions = {
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  methods: ['GET','POST','PUT','DELETE','OPTIONS'],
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
app.use(fileUpload({
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024 },
  abortOnLimit: true,
  createParentPath: true,
}));

// ======================= PASSPORT =======================
app.use(passport.initialize());

// ======================= CONNECT DATABASE =======================
connectDB();

// ======================= SOCKET.IO SETUP =======================
// ⭐️ Replaced inline code with dedicated initializer function
const io = initializeSocketIO(httpServer, app); 
console.log('✅ Socket.IO server initialized.');


// ======================= ROUTES =======================
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomsRoutes);
app.use('/api/routines', routinesRoutes); // Renamed from selfstudy for clarity
app.use('/api/sessions', sessionsRoutes); // ⭐️ ADDED: The core session route
app.use('/api/interactions', interactionsRoutes);
app.use('/api/ai', aiRoutes);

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