// backend/routes/rooms.js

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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

/* =====================================================
   ✅ CREATE NEW ROOM (Auto Code + Manual Subject + Optional PDF)
===================================================== */
router.post(
  '/',
  authenticateToken,
  requireRole('teacher'),
  [body('title').trim().notEmpty()],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const { title } = req.body;

      // ✅ Generate unique code automatically
      const code = await Room.generateUniqueCode();

      // ✅ Create new room
      const room = await Room.create({
        title,
        code,
        teacher_id: req.user._id,
      });

      // ✅ If teacher uploads PDF during creation
      if (req.files && req.files.pdf) {
        const pdf = req.files.pdf;

        if (!pdf.mimetype.includes('pdf'))
          return res.status(400).json({ message: 'Only PDF files allowed' });

        const uploadDir = path.join(__dirname, '..', 'uploads', 'pdfs');
        await fs.mkdir(uploadDir, { recursive: true });

        const filename = `${room._id}_${Date.now()}.pdf`;
        const filepath = path.join(uploadDir, filename);

        await pdf.mv(filepath);

        room.pdf_path = filepath;
        room.pdf_name = pdf.name;
        room.pdf_uploaded_at = Date.now();
        await room.save();
      }

      res.status(201).json({
        message: 'Room created successfully',
        room,
      });
    } catch (error) {
      console.error('❌ Error creating room:', error);
      next(error);
    }
  }
);

/* =====================================================
   📋 GET ALL ROOMS FOR CURRENT USER
===================================================== */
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

    // ✅ Return array always (avoid rooms.map error)
    res.json(Array.isArray(rooms) ? rooms : []);
  } catch (error) {
    next(error);
  }
});

/* =====================================================
   📄 UPLOAD OR REPLACE PDF AFTER ROOM CREATION
===================================================== */
router.post(
  '/:id/pdf/upload',
  authenticateToken,
  requireRole('teacher'),
  async (req, res, next) => {
    try {
      if (!req.files || !req.files.pdf)
        return res.status(400).json({ message: 'No PDF file uploaded' });

      const room = await Room.findById(req.params.id);
      if (!room) return res.status(404).json({ message: 'Room not found' });

      if (room.teacher_id.toString() !== req.user._id.toString())
        return res.status(403).json({ message: 'Access denied' });

      const pdf = req.files.pdf;

      if (!pdf.mimetype.includes('pdf'))
        return res.status(400).json({ message: 'Only PDF files allowed' });

      const uploadDir = path.join(__dirname, '..', 'uploads', 'pdfs');
      await fs.mkdir(uploadDir, { recursive: true });

      const filename = `${room._id}_${Date.now()}.pdf`;
      const filepath = path.join(uploadDir, filename);

      await pdf.mv(filepath);

      // Delete old one if exists
      if (room.pdf_path) {
        try {
          await fs.unlink(room.pdf_path);
        } catch (err) {
          console.warn('⚠️ Old PDF not found for deletion');
        }
      }

      room.pdf_path = filepath;
      room.pdf_name = pdf.name;
      room.pdf_uploaded_at = Date.now();
      await room.save();

      req.app.get('io').to(room._id.toString()).emit('pdf-uploaded', {
        roomId: room._id,
        pdfName: pdf.name,
      });

      res.json({
        message: 'PDF uploaded successfully',
        pdf: { name: pdf.name, size: pdf.size },
      });
    } catch (error) {
      next(error);
    }
  }
);

/* =====================================================
   👥 JOIN ROOM (Student)
===================================================== */
router.post(
  '/join',
  authenticateToken,
  requireRole('student'),
  [body('code').trim().notEmpty()],
  async (req, res, next) => {
    try {
      const { code } = req.body;
      const room = await Room.findOne({ code, is_active: true });
      if (!room) return res.status(404).json({ message: 'Room not found' });

      if (room.isStudentAllowed(req.user._id))
        return res.status(400).json({ message: 'Already joined this room' });

      room.addStudent(req.user._id);
      await room.save();

      res.json({ message: 'Successfully joined room', room });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
