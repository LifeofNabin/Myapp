const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs').promises;
const Room = require('../models/Room');
const Session = require('../models/Session');
const User = require('../models/User');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');
const { sendRoomInvitation } = require('../services/emailService');

// POST /api/rooms/create - Create a new room (Teacher only)
router.post('/create', 
  authenticateToken,
  requireRole('teacher'),
  [
    body('title').trim().notEmpty(),
    body('code').trim().isLength({ min: 6 }).toUpperCase(),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { title, code } = req.body;

      // Check if code already exists
      const existingRoom = await Room.findOne({ code });
      if (existingRoom) {
        return res.status(400).json({ message: 'Room code already exists' });
      }

      // Create room
      const room = await Room.create({
        title,
        code,
        teacher_id: req.user._id,
      });

      res.status(201).json({
        message: 'Room created successfully',
        room,
      });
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
      // Get rooms created by teacher
      rooms = await Room.find({ teacher_id: req.user._id })
        .populate('allowed_students', 'name email')
        .sort({ createdAt: -1 });
    } else {
      // Get rooms where student is allowed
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

    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    // Check access
    if (
      req.user.role === 'student' && 
      !room.isStudentAllowed(req.user._id)
    ) {
      return res.status(403).json({ message: 'Access denied' });
    }

    if (
      req.user.role === 'teacher' && 
      room.teacher_id._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json({ room });
  } catch (error) {
    next(error);
  }
});

// POST /api/rooms/join - Join room with code (Student)
router.post('/join',
  authenticateToken,
  requireRole('student'),
  [body('code').trim().notEmpty().toUpperCase()],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { code } = req.body;

      // Find room
      const room = await Room.findOne({ code, is_active: true });
      if (!room) {
        return res.status(404).json({ message: 'Room not found or inactive' });
      }

      // Check if already joined
      if (room.isStudentAllowed(req.user._id)) {
        return res.status(400).json({ message: 'Already joined this room' });
      }

      // Add student
      try {
        room.addStudent(req.user._id);
        await room.save();
      } catch (error) {
        return res.status(400).json({ message: error.message });
      }

      res.json({
        message: 'Successfully joined room',
        room,
      });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/rooms/:roomId/add-student - Add student to room (Teacher)
router.post('/:roomId/add-student',
  authenticateToken,
  requireRole('teacher'),
  [body('studentEmail').isEmail().normalizeEmail()],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const room = await Room.findById(req.params.roomId);
      if (!room) {
        return res.status(404).json({ message: 'Room not found' });
      }

      // Check ownership
      if (room.teacher_id.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Access denied' });
      }

      // Find student
      const student = await User.findOne({ 
        email: req.body.studentEmail,
        role: 'student',
      });

      if (!student) {
        return res.status(404).json({ message: 'Student not found' });
      }

      // Add student
      try {
        room.addStudent(student._id);
        await room.save();

        // Send invitation email
        await sendRoomInvitation(
          student.email,
          room.title,
          room.code,
          req.user.name
        );

        res.json({
          message: 'Student added successfully',
          room,
        });
      } catch (error) {
        return res.status(400).json({ message: error.message });
      }
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/rooms/:roomId/remove-student - Remove student (Teacher)
router.post('/:roomId/remove-student',
  authenticateToken,
  requireRole('teacher'),
  [body('studentId').notEmpty()],
  async (req, res, next) => {
    try {
      const room = await Room.findById(req.params.roomId);
      if (!room) {
        return res.status(404).json({ message: 'Room not found' });
      }

      if (room.teacher_id.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Access denied' });
      }

      room.removeStudent(req.body.studentId);
      await room.save();

      res.json({ message: 'Student removed successfully', room });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/rooms/:roomId/pdf/upload - Upload PDF (Teacher)
router.post('/:roomId/pdf/upload',
  authenticateToken,
  requireRole('teacher'),
  async (req, res, next) => {
    try {
      if (!req.files || !req.files.pdf) {
        return res.status(400).json({ message: 'No PDF file uploaded' });
      }

      const room = await Room.findById(req.params.roomId);
      if (!room) {
        return res.status(404).json({ message: 'Room not found' });
      }

      if (room.teacher_id.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const pdf = req.files.pdf;

      // Validate file type
      if (!pdf.mimetype.includes('pdf')) {
        return res.status(400).json({ message: 'Only PDF files allowed' });
      }

      // Create upload directory if not exists
      const uploadDir = path.join(__dirname, '..', 'uploads', 'pdfs');
      await fs.mkdir(uploadDir, { recursive: true });

      // Generate unique filename
      const filename = `${room._id}_${Date.now()}.pdf`;
      const filepath = path.join(uploadDir, filename);

      // Save file
      await pdf.mv(filepath);

      // Delete old PDF if exists
      if (room.pdf_path) {
        try {
          await fs.unlink(room.pdf_path);
        } catch (error) {
          console.error('Error deleting old PDF:', error);
        }
      }

      // Update room
      room.pdf_path = filepath;
      room.pdf_name = pdf.name;
      await room.save();

      // Notify students via Socket.IO (handled in server.js)
      req.app.get('io').to(room._id.toString()).emit('pdf-uploaded', {
        roomId: room._id,
        pdfName: pdf.name,
      });

      res.json({
        message: 'PDF uploaded successfully',
        pdf: {
          name: pdf.name,
          size: pdf.size,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/rooms/:roomId/pdf/download - Download room PDF
router.get('/:roomId/pdf/download',
  authenticateToken,
  async (req, res, next) => {
    try {
      const room = await Room.findById(req.params.roomId);
      if (!room) {
        return res.status(404).json({ message: 'Room not found' });
      }

      // Check access
      if (
        req.user.role === 'student' && 
        !room.isStudentAllowed(req.user._id)
      ) {
        return res.status(403).json({ message: 'Access denied' });
      }

      if (!room.pdf_path) {
        return res.status(404).json({ message: 'No PDF available' });
      }

      // Send file
      res.sendFile(room.pdf_path);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/rooms/:roomId/pdf - Delete room PDF (Teacher)
router.delete('/:roomId/pdf',
  authenticateToken,
  requireRole('teacher'),
  async (req, res, next) => {
    try {
      const room = await Room.findById(req.params.roomId);
      if (!room) {
        return res.status(404).json({ message: 'Room not found' });
      }

      if (room.teacher_id.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Access denied' });
      }

      if (!room.pdf_path) {
        return res.status(404).json({ message: 'No PDF to delete' });
      }

      // Delete file
      try {
        await fs.unlink(room.pdf_path);
      } catch (error) {
        console.error('Error deleting PDF:', error);
      }

      // Update room
      room.pdf_path = null;
      room.pdf_name = null;
      await room.save();

      res.json({ message: 'PDF deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/rooms/:roomId/notify - Send notification to students (Teacher)
router.post('/:roomId/notify',
  authenticateToken,
  requireRole('teacher'),
  [body('message').trim().notEmpty()],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const room = await Room.findById(req.params.roomId);
      if (!room) {
        return res.status(404).json({ message: 'Room not found' });
      }

      if (room.teacher_id.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Access denied' });
      }

      // Add notification
      room.notifications.push({
        message: req.body.message,
        read_by: [],
      });
      await room.save();

      // Emit via Socket.IO
      req.app.get('io').to(room._id.toString()).emit('notification', {
        roomId: room._id,
        message: req.body.message,
        timestamp: new Date(),
      });

      res.json({ message: 'Notification sent successfully' });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/rooms/:roomId/session/start - Start study session
router.post('/:roomId/session/start',
  authenticateToken,
  requireRole('student'),
  async (req, res, next) => {
    try {
      const room = await Room.findById(req.params.roomId);
      if (!room) {
        return res.status(404).json({ message: 'Room not found' });
      }

      if (!room.isStudentAllowed(req.user._id)) {
        return res.status(403).json({ message: 'Access denied' });
      }

      // Check for active session
      const activeSession = await Session.findOne({
        room_id: room._id,
        student_id: req.user._id,
        is_active: true,
      });

      if (activeSession) {
        return res.status(400).json({ 
          message: 'Active session already exists',
          sessionId: activeSession._id,
        });
      }

      // Create session
      const session = await Session.create({
        room_id: room._id,
        student_id: req.user._id,
      });

      // Join Socket.IO room
      req.app.get('io').to(room._id.toString()).emit('student-joined', {
        studentId: req.user._id,
        studentName: req.user.name,
        sessionId: session._id,
      });

      res.status(201).json({
        message: 'Session started successfully',
        session,
      });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/rooms/:roomId/session/:sessionId/end - End study session
router.post('/:roomId/session/:sessionId/end',
  authenticateToken,
  requireRole('student'),
  async (req, res, next) => {
    try {
      const session = await Session.findOne({
        _id: req.params.sessionId,
        room_id: req.params.roomId,
        student_id: req.user._id,
      });

      if (!session) {
        return res.status(404).json({ message: 'Session not found' });
      }

      if (!session.is_active) {
        return res.status(400).json({ message: 'Session already ended' });
      }

      // End session
      session.is_active = false;
      session.end_time = new Date();
      
      // Calculate summary
      session.calculateSummary();
      await session.save();

      // Emit via Socket.IO
      req.app.get('io').to(req.params.roomId).emit('student-left', {
        studentId: req.user._id,
        sessionId: session._id,
      });

      res.json({
        message: 'Session ended successfully',
        summary: session.summary,
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/rooms/:roomId/report - Get historical report (Teacher)
router.get('/:roomId/report',
  authenticateToken,
  requireRole('teacher'),
  async (req, res, next) => {
    try {
      const room = await Room.findById(req.params.roomId);
      if (!room) {
        return res.status(404).json({ message: 'Room not found' });
      }

      if (room.teacher_id.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const { startDate, endDate } = req.query;

      // Build query
      const query = {
        room_id: room._id,
        is_active: false,
      };

      if (startDate && endDate) {
        query.start_time = {
          $gte: new Date(startDate),
          $lte: new Date(endDate),
        };
      }

      // Get sessions
      const sessions = await Session.find(query)
        .populate('student_id', 'name email')
        .sort({ start_time: -1 });

      res.json({ sessions });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/rooms/:roomId/active-sessions - Get active sessions (Teacher)
router.get('/:roomId/active-sessions',
  authenticateToken,
  requireRole('teacher'),
  async (req, res, next) => {
    try {
      const room = await Room.findById(req.params.roomId);
      if (!room) {
        return res.status(404).json({ message: 'Room not found' });
      }

      if (room.teacher_id.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const activeSessions = await Session.find({
        room_id: room._id,
        is_active: true,
      }).populate('student_id', 'name email');

      res.json({ sessions: activeSessions });
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;