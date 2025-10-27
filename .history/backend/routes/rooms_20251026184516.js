import express from 'express';
import path from 'path';
import fs from 'fs/promises';
import Room from '../models/Room.js';
import Session from '../models/Session.js';
import User from '../models/User.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { body, validationResult } from 'express-validator';
import { sendRoomInvitation } from '../services/emailService.js';
import { fileURLToPath } from 'url';

// Fix for __dirname in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// POST /api/rooms/create - Create a new room (Teacher only)
router.post(
  '/create',
  authenticateToken,
  requireRole('teacher'),
  [body('title').trim().notEmpty(), body('code').trim().isLength({ min: 6 }).toUpperCase()],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const { title, code } = req.body;

      const existingRoom = await Room.findOne({ code });
      if (existingRoom) return res.status(400).json({ message: 'Room code already exists' });

      const room = await Room.create({
        title,
        code,
        teacher_id: req.user._id,
      });

      res.status(201).json({ message: 'Room created successfully', room });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/rooms - Get all rooms for current user
router.get('/', authenticateToken, async (req, res, next) => {
  try {
    let rooms;

    if (req.user.role === 'teacher') {
      rooms = await Room.find({ teacher_id: req.user._id })
        .populate('allowed_students', 'name email')
        .sort({ createdAt: -1 });
    } else {
      rooms = await Room.find({
        allowed_students: req.user._id,
        is_active: true,
      })
        .populate('teacher_id', 'name email')
        .sort({ createdAt: -1 });
    }

    res.json({ rooms });
  } catch (error) {
    next(error);
  }
});

// GET /api/rooms/:roomId - Get room details
router.get('/:roomId', authenticateToken, async (req, res, next) => {
  try {
    const room = await Room.findById(req.params.roomId)
      .populate('teacher_id', 'name email')
      .populate('allowed_students', 'name email');

    if (!room) return res.status(404).json({ message: 'Room not found' });

    if (req.user.role === 'student' && !room.isStudentAllowed(req.user._id))
      return res.status(403).json({ message: 'Access denied' });

    if (req.user.role === 'teacher' && room.teacher_id._id.toString() !== req.user._id.toString())
      return res.status(403).json({ message: 'Access denied' });

    res.json({ room });
  } catch (error) {
    next(error);
  }
});

// POST /api/rooms/join - Join room with code (Student)
router.post(
  '/join',
  authenticateToken,
  requireRole('student'),
  [body('code').trim().notEmpty().toUpperCase()],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const { code } = req.body;
      const room = await Room.findOne({ code, is_active: true });
      if (!room) return res.status(404).json({ message: 'Room not found or inactive' });

      if (room.isStudentAllowed(req.user._id))
        return res.status(400).json({ message: 'Already joined this room' });

      try {
        room.addStudent(req.user._id);
        await room.save();
      } catch (error) {
        return res.status(400).json({ message: error.message });
      }

      res.json({ message: 'Successfully joined room', room });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/rooms/:roomId/add-student - Add student (Teacher)
router.post(
  '/:roomId/add-student',
  authenticateToken,
  requireRole('teacher'),
  [body('studentEmail').isEmail().normalizeEmail()],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const room = await Room.findById(req.params.roomId);
      if (!room) return res.status(404).json({ message: 'Room not found' });

      if (room.teacher_id.toString() !== req.user._id.toString())
        return res.status(403).json({ message: 'Access denied' });

      const student = await User.findOne({ email: req.body.studentEmail, role: 'student' });
      if (!student) return res.status(404).json({ message: 'Student not found' });

      try {
        room.addStudent(student._id);
        await room.save();

        await sendRoomInvitation(student.email, room.title, room.code, req.user.name);

        res.json({ message: 'Student added successfully', room });
      } catch (error) {
        return res.status(400).json({ message: error.message });
      }
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/rooms/:roomId/remove-student - Remove student (Teacher)
router.post(
  '/:roomId/remove-student',
  authenticateToken,
  requireRole('teacher'),
  [body('studentId').notEmpty()],
  async (req, res, next) => {
    try {
      const room = await Room.findById(req.params.roomId);
      if (!room) return res.status(404).json({ message: 'Room not found' });

      if (room.teacher_id.toString() !== req.user._id.toString())
        return res.status(403).json({ message: 'Access denied' });

      room.removeStudent(req.body.studentId);
      await room.save();

      res.json({ message: 'Student removed successfully', room });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/rooms/:roomId/pdf/upload - Upload PDF (Teacher)
router.post(
  '/:roomId/pdf/upload',
  authenticateToken,
  requireRole('teacher'),
  async (req, res, next) => {
    try {
      if (!req.files || !req.files.pdf) return res.status(400).json({ message: 'No PDF file uploaded' });

      const room = await Room.findById(req.params.roomId);
      if (!room) return res.status(404).json({ message: 'Room not found' });

      if (room.teacher_id.toString() !== req.user._id.toString())
        return res.status(403).json({ message: 'Access denied' });

      const pdf = req.files.pdf;
      if (!pdf.mimetype.includes('pdf')) return res.status(400).json({ message: 'Only PDF files allowed' });

      const uploadDir = path.join(__dirname, '..', 'uploads', 'pdfs');
      await fs.mkdir(uploadDir, { recursive: true });

      const filename = `${room._id}_${Date.now()}.pdf`;
      const filepath = path.join(uploadDir, filename);

      await pdf.mv(filepath);

      if (room.pdf_path) {
        try {
          await fs.unlink(room.pdf_path);
        } catch (error) {
          console.error('Error deleting old PDF:', error);
        }
      }

      room.pdf_path = filepath;
      room.pdf_name = pdf.name;
      await room.save();

      req.app.get('io').to(room._id.toString()).emit('pdf-uploaded', {
        roomId: room._id,
        pdfName: pdf.name,
      });

      res.json({ message: 'PDF uploaded successfully', pdf: { name: pdf.name, size: pdf.size } });
    } catch (error) {
      next(error);
    }
  }
);

// Other routes (download, delete PDF, notify, sessions, reports) remain unchanged
// — just use the same pattern as above.

export default router;
