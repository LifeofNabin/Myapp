/**
 * FILE PATH: backend/routes/sessions.js
 * Handles the lifecycle of student study sessions (Start, End, Fetch).
 */

import express from 'express';
import Session from '../models/Session.js';
import Room from '../models/Room.js';
import Routine from '../models/Routine.js';
import { authenticateToken } from '../middleware/auth.js';
import { runPostSessionAnalysis } from '../services/aiService.js';
import { calculateFinalMetrics } from '../services/nlpService.js';

const router = express.Router();

// -----------------------------------------------------------
// 1. POST /api/sessions/start
// Creates a new study session (handles both room and self-study).
// -----------------------------------------------------------
router.post('/start', authenticateToken, async (req, res, next) => {
  try {
    const { document_id, room_id } = req.body;
    const student_id = req.user._id;

    // ✅ Allow either document_id or room_id
    if (!document_id && !room_id) {
      return res.status(400).json({ message: 'Either Room ID or Document ID is required to start a session.' });
    }

    // 1. Check for existing active session
    const existingSession = await Session.findOne({
      student_id,
      is_active: true,
    });

    if (existingSession) {
      console.log(`User ${student_id} already has active session ${existingSession._id}`);
      const session = await Session.findById(existingSession._id).populate('room_id').exec();

      return res.status(200).json({
        session: {
          ...session.toObject(),
          document_path: session.document_path || session.room_id?.pdf_path,
        },
        message: 'Existing active session returned',
      });
    }

    // 2. Determine document source (Room vs Routine)
    let documentPath = null;
    let roomReference = room_id || null;
    let docReference = document_id || null;

    if (room_id) {
      const room = await Room.findById(room_id);
      if (!room) return res.status(404).json({ message: 'Room not found' });
      documentPath = room.pdf_path || null;
    } else if (document_id) {
      const routine = await Routine.findOne({ 'documents._id': document_id });
      if (routine) {
        const doc = routine.documents.find((d) => d._id.toString() === document_id);
        documentPath = doc?.path || null;
      }
      if (!documentPath) {
        return res.status(404).json({ message: 'Document path could not be determined.' });
      }
    }

    // 3. Create new session
    const newSession = new Session({
      student_id,
      room_id: roomReference,
      document_id: docReference,
      document_path: documentPath,
      start_time: new Date(),
      is_active: true,
    });

    await newSession.save();

    console.log(`✅ New session created: ${newSession._id} | Document Path: ${documentPath}`);

    res.status(201).json({
      session: {
        ...newSession.toObject(),
        document_path: documentPath,
      },
    });
  } catch (error) {
    console.error('❌ Error creating session:', error);
    next(error);
  }
});

// -----------------------------------------------------------
// 2. POST /api/sessions/:sessionId/end
// Marks a session as inactive, calculates final metrics, and triggers AI analysis.
// -----------------------------------------------------------
router.post('/:sessionId/end', authenticateToken, async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    const student_id = req.user._id;

    const session = await Session.findOne({
      _id: sessionId,
      student_id,
      is_active: true,
    });

    if (!session) {
      return res.status(404).json({ message: 'Active session not found or unauthorized.' });
    }

    session.end_time = new Date();
    session.is_active = false;
    session.duration_seconds = Math.round((session.end_time.getTime() - session.start_time.getTime()) / 1000);

    console.log(`⏱️ Calculating final metrics for session ${sessionId}...`);
    const finalMetrics = await calculateFinalMetrics(session._id);
    session.metrics = finalMetrics;

    await session.save();

    console.log(`🧠 Triggering post-session AI analysis for session ${sessionId}...`);
    runPostSessionAnalysis(session._id)
      .then(() => console.log(`✅ AI analysis started for ${sessionId}`))
      .catch((err) => console.error(`❌ Error triggering AI for ${sessionId}:`, err));

    console.log(`✅ Session ${sessionId} ended successfully.`);
    res.status(200).json({
      message: 'Session ended and analysis triggered.',
      session: session.toObject(),
    });
  } catch (error) {
    console.error('❌ Error ending session:', error);
    next(error);
  }
});

// -----------------------------------------------------------
// 3. GET /api/sessions/:sessionId
// Retrieves specific session details.
// -----------------------------------------------------------
router.get('/:sessionId', authenticateToken, async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    const session = await Session.findById(sessionId)
      .populate('student_id', 'username email')
      .populate('room_id', 'title')
      .exec();

    if (!session || session.student_id._id.toString() !== req.user._id.toString()) {
      return res.status(404).json({ message: 'Session not found or unauthorized.' });
    }

    res.json({ session });
  } catch (error) {
    console.error('❌ Error fetching session:', error);
    next(error);
  }
});

// -----------------------------------------------------------
// 4. GET /api/sessions/active
// Retrieves the current active session details for the user.
// -----------------------------------------------------------
router.get('/active', authenticateToken, async (req, res, next) => {
  try {
    const session = await Session.findOne({
      student_id: req.user._id,
      is_active: true,
    })
      .populate('room_id')
      .exec();

    if (!session) {
      return res.status(404).json({ message: 'No active session found' });
    }

    const documentPath = session.document_path || session.room_id?.pdf_path;
    res.json({
      session: {
        ...session.toObject(),
        document_path: documentPath,
      },
    });
  } catch (error) {
    console.error('❌ Error fetching active session:', error);
    next(error);
  }
});

export default router;
