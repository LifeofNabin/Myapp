// backend/routes/interactions.js

import express from 'express';
import Session from '../models/Session.js';
import Room from '../models/Room.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { body, validationResult } from 'express-validator';

const router = express.Router();

// POST /api/interactions/session/:sessionId - Add interaction to session
router.post('/session/:sessionId',
  authenticateToken,
  requireRole('student'),
  [
    body('type').isIn(['highlight', 'scroll', 'zoom', 'page_change', 'webcam']),
    body('data').isObject(),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const session = await Session.findOne({
        _id: req.params.sessionId,
        student_id: req.user._id,
        is_active: true,
      });

      if (!session) {
        return res.status(404).json({ message: 'Active session not found' });
      }

      // Add interaction
      session.addInteraction(req.body.type, req.body.data);
      await session.save();

      // Emit real-time update via Socket.IO
      const roomId = session.room_id;
      if (roomId) {
        req.app.get('io').to(roomId.toString()).emit('student-interaction', {
          sessionId: session._id,
          studentId: req.user._id,
          studentName: req.user.name,
          type: req.body.type,
          data: req.body.data,
          timestamp: new Date(),
        });
      }

      res.json({ message: 'Interaction recorded' });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/interactions/session/:sessionId/batch - Add multiple interactions
router.post('/session/:sessionId/batch',
  authenticateToken,
  requireRole('student'),
  [body('interactions').isArray({ min: 1 })],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const session = await Session.findOne({
        _id: req.params.sessionId,
        student_id: req.user._id,
        is_active: true,
      });

      if (!session) {
        return res.status(404).json({ message: 'Active session not found' });
      }

      // Add all interactions
      req.body.interactions.forEach(interaction => {
        if (['highlight', 'scroll', 'zoom', 'page_change', 'webcam'].includes(interaction.type)) {
          session.addInteraction(interaction.type, interaction.data);
        }
      });

      await session.save();

      res.json({ message: 'Interactions recorded', count: req.body.interactions.length });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/interactions/session/:sessionId - Get session interactions
router.get('/session/:sessionId',
  authenticateToken,
  async (req, res, next) => {
    try {
      const session = await Session.findById(req.params.sessionId);

      if (!session) {
        return res.status(404).json({ message: 'Session not found' });
      }

      // Check access
      if (req.user.role === 'student' && session.student_id.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Access denied' });
      }

      if (req.user.role === 'teacher') {
        if (session.room_id) {
          const room = await Room.findById(session.room_id);
          if (!room || room.teacher_id.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Access denied' });
          }
        } else {
          return res.status(403).json({ message: 'Access denied' });
        }
      }

      // Filter interactions by type if requested
      let interactions = session.interactions;
      if (req.query.type) {
        interactions = interactions.filter(i => i.type === req.query.type);
      }

      res.json({ 
        interactions,
        summary: session.summary,
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/interactions/session/:sessionId/analytics - Get detailed analytics
router.get('/session/:sessionId/analytics',
  authenticateToken,
  async (req, res, next) => {
    try {
      const session = await Session.findById(req.params.sessionId)
        .populate('student_id', 'name email');

      if (!session) {
        return res.status(404).json({ message: 'Session not found' });
      }

      // Check access
      if (req.user.role === 'student' && session.student_id._id.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Access denied' });
      }

      if (req.user.role === 'teacher' && session.room_id) {
        const room = await Room.findById(session.room_id);
        if (!room || room.teacher_id.toString() !== req.user._id.toString()) {
          return res.status(403).json({ message: 'Access denied' });
        }
      }

      // Calculate detailed analytics
      const pageTimeData = session.getPageTimeAnalytics ? session.getPageTimeAnalytics() : {};
      
      const highlights = session.interactions.filter(i => i.type === 'highlight');
      const highlightedWords = highlights.flatMap(h => h.data.words || []);
      
      const webcamData = session.interactions.filter(i => i.type === 'webcam');
      const blinkRates = webcamData
        .filter(w => w.data.blink_rate)
        .map(w => ({ timestamp: w.timestamp, rate: w.data.blink_rate }));
      
      const postureData = webcamData
        .filter(w => w.data.posture)
        .map(w => ({ timestamp: w.timestamp, posture: w.data.posture }));
      
      const presenceData = webcamData.map(w => ({
        timestamp: w.timestamp,
        present: w.data.presence || false,
      }));

      const distractions = webcamData
        .filter(w => w.data.objects && w.data.objects.length > 0)
        .map(w => ({
          timestamp: w.timestamp,
          objects: w.data.objects,
        }));

      const analytics = {
        session: {
          id: session._id,
          student: session.student_id,
          start_time: session.start_time,
          end_time: session.end_time,
          is_active: session.is_active,
        },
        summary: session.summary,
        pageTime: pageTimeData,
        highlights: {
          total: highlights.length,
          words: highlightedWords,
          byPage: highlights.reduce((acc, h) => {
            const page = h.data.page;
            acc[page] = (acc[page] || 0) + 1;
            return acc;
          }, {}),
        },
        webcam: {
          blinkRates,
          postureData,
          presenceData,
          distractions,
        },
        scrolls: session.interactions.filter(i => i.type === 'scroll').length,
        zooms: session.interactions.filter(i => i.type === 'zoom').length,
      };

      res.json({ analytics });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/interactions/session/:sessionId/highlights - Get all highlights
router.get('/session/:sessionId/highlights',
  authenticateToken,
  async (req, res, next) => {
    try {
      const session = await Session.findById(req.params.sessionId);

      if (!session) {
        return res.status(404).json({ message: 'Session not found' });
      }

      // Check access
      if (req.user.role === 'student' && session.student_id.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const highlights = session.interactions
        .filter(i => i.type === 'highlight')
        .map(h => ({
          words: h.data.words,
          page: h.data.page,
          timestamp: h.timestamp,
        }));

      res.json({ highlights });
    } catch (error) {
      next(error);
    }
  }
);

export default router;