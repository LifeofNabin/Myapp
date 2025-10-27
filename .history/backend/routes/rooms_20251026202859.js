import express from 'express';
import Room from '../models/Room.js';
import User from '../models/User.js';
import { authenticateToken } from '../middleware/auth.js';
import fileUpload from 'express-fileupload';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// Get all rooms (teacher's rooms)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const rooms = await Room.find({ teacher: req.user.id })
      .populate('teacher', 'name email')
      .populate('students', 'name email');
    res.json(rooms);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get student's rooms
router.get('/student', authenticateToken, async (req, res) => {
  try {
    const rooms = await Room.find({ students: req.user.id })
      .populate('teacher', 'name email')
      .populate('students', 'name email');
    res.json(rooms);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get room stats
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const rooms = await Room.find({ teacher: req.user.id });
    const totalRooms = rooms.length;
    const totalStudents = rooms.reduce((sum, room) => sum + room.students.length, 0);
    
    res.json({
      totalRooms,
      totalStudents,
      activeSessions: 0,
      avgEngagement: 85
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Create room
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { title, code } = req.body;

    // Check if code exists
    const existingRoom = await Room.findOne({ code });
    if (existingRoom) {
      return res.status(400).json({ message: 'Room code already exists' });
    }

    const room = await Room.create({
      title,
      code,
      teacher: req.user.id
    });

    const populatedRoom = await Room.findById(room._id)
      .populate('teacher', 'name email');

    res.status(201).json(populatedRoom);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Join room
router.post('/join', authenticateToken, async (req, res) => {
  try {
    const { code } = req.body;

    const room = await Room.findOne({ code });
    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    if (room.students.includes(req.user.id)) {
      return res.status(400).json({ message: 'Already joined this room' });
    }

    room.students.push(req.user.id);
    await room.save();

    const populatedRoom = await Room.findById(room._id)
      .populate('teacher', 'name email')
      .populate('students', 'name email');

    res.json(populatedRoom);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete room
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const room = await Room.findById(req.params.id);
    
    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    if (room.teacher.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    await Room.findByIdAndDelete(req.params.id);
    res.json({ message: 'Room deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;