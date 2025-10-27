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

// ======================= SOCKET.IO =======================
const io = new Server(httpServer, { cors: corsOptions, transports: ['websocket','polling'] });
app.set('io', io);
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('join-room', ({ roomId }) => {
    socket.join(roomId);
    console.log(`Socket ${socket.id} joined room ${roomId}`);
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// ======================= ROUTES =======================
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomsRoutes);
app.use('/api/selfstudy', routinesRoutes);
app.use('/api/interactions', interactionsRoutes);
app.use('/api/ai', aiRoutes);

// ======================= HEALTH CHECK & ROOT =======================
app.get('/health', (req,res) => res.json({ status:'ok' }));
app.get('/', (req,res) => res.json({ message:'StudyPulse API', status:'running' }));

// ======================= 404 =======================
app.use((req,res) => res.status(404).json({ message:'Route not found', path:req.originalUrl }));

// ======================= ERROR HANDLER =======================
app.use(errorHandler);

// ======================= START SERVER =======================
const PORT = parseInt(process.env.PORT) || 5001;
httpServer.listen(PORT, () => console.log(`Server running on port ${PORT}`));
