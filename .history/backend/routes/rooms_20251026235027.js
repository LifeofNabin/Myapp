import express from 'express';
import Room from '../models/Room.js';
import { isAuthenticated } from '../middleware/auth.js';
import path from 'path';
import fs from 'fs';

const router = express.Router();

// 🟢 Create Room (auto ID, manual subject/time, optional PDF)
router.post('/create', isAuthenticated, async (req, res) => {
  try {
    const { title, subject, time } = req.body;

    if (!title) {
      return res.status(400).json({ message: 'Title is required.' });
    }

    // 🔹 Auto-generate unique room code
    const code = await Room.generateUniqueCode();

    const roomData = {
      title,
      code,
      teacher_id: req.user._id,
      subject,
      time,
    };

    // 🔹 Handle PDF if uploaded
    if (req.files && req.files.pdf) {
      const pdfFile = req.files.pdf;
      const uploadDir = 'uploads/rooms';
      if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

      const pdfName = `${Date.now()}_${pdfFile.name}`;
      const pdfPath = path.join(uploadDir, pdfName);
      await pdfFile.mv(pdfPath);

      roomData.pdf_path = pdfPath;
      roomData.pdf_name = pdfFile.name;
      roomData.pdf_uploaded_at = Date.now();
    }

    const room = new Room(roomData);
    await room.save();

    res.status(201).json({
      message: 'Room created successfully',
      room,
    });
  } catch (err) {
    console.error('Error creating room:', err);
    res.status(500).json({ message: 'Failed to create room', error: err.message });
  }
});

// 🟡 Upload/Replace PDF later (optional)
router.post('/:roomId/upload-pdf', isAuthenticated, async (req, res) => {
  try {
    if (!req.files || !req.files.pdf) {
      return res.status(400).json({ message: 'No PDF uploaded' });
    }

    const room = await Room.findById(req.params.roomId);
    if (!room) return res.status(404).json({ message: 'Room not found' });

    const pdfFile = req.files.pdf;
    const uploadDir = 'uploads/rooms';
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

    const pdfName = `${Date.now()}_${pdfFile.name}`;
    const pdfPath = path.join(uploadDir, pdfName);
    await pdfFile.mv(pdfPath);

    room.pdf_path = pdfPath;
    room.pdf_name = pdfFile.name;
    room.pdf_uploaded_at = Date.now();
    await room.save();

    res.status(200).json({ message: 'PDF uploaded successfully', pdf: room.pdf_name });
  } catch (err) {
    console.error('Error uploading PDF:', err);
    res.status(500).json({ message: 'Failed to upload PDF', error: err.message });
  }
});

export default router;
