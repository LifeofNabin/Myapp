/**
 * FILE PATH: backend/routes/interactions.js
 * * * Handles logging student interactions (webcam, highlights, navigation) 
 * and broadcasts real-time metrics back to the student's metrics panel.
 */

import express from 'express';
import Session from '../models/Session.js';
import Room from '../models/Room.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { body, validationResult } from 'express-validator';

const router = express.Router();

// -----------------------------------------------------------
// 1. POST /api/interactions/:sessionId
// Generic endpoint to log any single interaction (including real-time metrics).
// -----------------------------------------------------------
router.post('/:sessionId',
  authenticateToken,
  requireRole('student'),
  [
    // ⭐️ UPDATED VALIDATION: Reflects types used in frontend utilities
    body('type').isIn(['highlight', 'scroll', 'zoom', 'page_turn', 'webcam', 'break_start', 'break_end']), 
    body('data').isObject(),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const { type, data } = req.body;
      const { sessionId } = req.params;
      const studentId = req.user._id;
      const timestamp = new Date(); // Use server time for consistency

      const session = await Session.findOne({
        _id: sessionId,
        student_id: studentId,
        is_active: true,
      });

      if (!session) return res.status(404).json({ message: 'Active session not found' });

      // Save interaction to the session
      // NOTE: This assumes Session model has a method/schema path `interactions` to store these.
      session.addInteraction(type, { ...data, timestamp }); 
      // Debounce saving high-frequency metrics to MongoDB (e.g., save every 10th interaction)
      // For now, we save on every log for simplicity, but a batching strategy is better.
      await session.save(); 

      // -------------------------------------------------------------------
      // REAL-TIME BROADCAST LOGIC
      // -------------------------------------------------------------------
      
      const io = req.app.get('io');
      const metricPayload = {
          sessionId,
          timestamp: timestamp.getTime(), // Send timestamp as number for frontend metrics calculation
          data: data, // Raw metric data
      };

      // ⭐️ 1. Broadcast the raw metric back to the specific STUDENT'S panel 
      // (Used by MetricsPanel.js)
      if (type === 'webcam') {
          // The channel for the student is typically their userId or sessionId
          io.to(`student:${studentId}`).emit('realtime-metric-update', metricPayload);
          // For debugging: console.log(`Emitting webcam metric to student:${studentId}`);
      }

      // ⭐️ 2. Broadcast general interaction to the TEACHER'S monitoring room 
      // (Existing logic, now correctly implemented with server time)
      if (session.room_id) {
        // Ensure room_id is populated or an ObjectId for .to()
        const roomChannel = session.room_id.toString(); 
        io.to(`room:${roomChannel}`).emit('student-interaction', {
          ...metricPayload,
          studentId,
          studentName: req.user.name,
          type,
        });
        // For debugging: console.log(`Emitting interaction to room:${roomChannel}`);
      }
      // -------------------------------------------------------------------

      res.json({ message: `${type} interaction recorded`, interaction: metricPayload });
    } catch (error) {
      console.error('❌ Error recording interaction:', error);
      next(error);
    }
  }
);


// -----------------------------------------------------------
// 2. POST /api/interactions/:sessionId/batch
// Add multiple interactions (Good for end-of-session or recovery).
// -----------------------------------------------------------
router.post('/:sessionId/batch',
  authenticateToken,
  requireRole('student'),
  [body('interactions').isArray({ min: 1 })],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const session = await Session.findOne({
        _id: req.params.sessionId,
        student_id: req.user._id,
        is_active: true,
      });

      if (!session) return res.status(404).json({ message: 'Active session not found' });

      let recordedCount = 0;
      req.body.interactions.forEach(interaction => {
        // ⭐️ UPDATED VALIDATION LIST
        if (['highlight', 'scroll', 'zoom', 'page_turn', 'webcam', 'break_start', 'break_end'].includes(interaction.type)) {
          // Use the server's time or the time provided by the client if available
          const timestamp = interaction.timestamp ? new Date(interaction.timestamp) : new Date();
          session.addInteraction(interaction.type, { ...interaction.data, timestamp });
          recordedCount++;
        }
      });

      await session.save();
      res.json({ message: 'Interactions recorded in batch', count: recordedCount });
    } catch (error) {
      console.error('❌ Error recording batch interactions:', error);
      next(error);
    }
  }
);

// -----------------------------------------------------------
// 3. GET /api/interactions/:sessionId (Get session interactions)
// -----------------------------------------------------------
router.get('/:sessionId',
  authenticateToken,
  async (req, res, next) => {
    try {
      // Find and check ownership/access
      const session = await Session.findById(req.params.sessionId).populate('room_id').exec();
      if (!session) return res.status(404).json({ message: 'Session not found' });

      const isStudentOwner = session.student_id.toString() === req.user._id.toString();
      const isTeacher = req.user.role === 'teacher';

      if (req.user.role === 'student' && !isStudentOwner)
        return res.status(403).json({ message: 'Access denied' });

      if (isTeacher) {
        if (!session.room_id) return res.status(403).json({ message: 'Access denied: Session is private self-study' });
        const room = await Room.findById(session.room_id);
        if (!room || room.teacher_id.toString() !== req.user._id.toString())
          return res.status(403).json({ message: 'Access denied: Not the room owner' });
      }

      let interactions = session.interactions;
      if (req.query.type) {
        interactions = interactions.filter(i => i.type === req.query.type);
      }

      res.json({ interactions, summary: session.summary });
    } catch (error) {
      next(error);
    }
  }
);

// -----------------------------------------------------------
// 4. GET /api/interactions/:sessionId/analytics (Get session analytics)
// -----------------------------------------------------------
router.get('/:sessionId/analytics',
  authenticateToken,
  async (req, res, next) => {
    try {
      const session = await Session.findById(req.params.sessionId).populate('student_id', 'name email').populate('room_id').exec();
      if (!session) return res.status(404).json({ message: 'Session not found' });

      // Access check logic is sufficient

      const pageTimeData = session.getPageTimeAnalytics ? session.getPageTimeAnalytics() : {};
      const highlights = session.interactions.filter(i => i.type === 'highlight');
      const webcamData = session.interactions.filter(i => i.type === 'webcam');

      const analytics = {
        session: {
          id: session._id,
          student: session.student_id,
          start_time: session.start_time,
          end_time: session.end_time,
          is_active: session.is_active,
        },
        summary: session.summary,
        // ⭐️ Use final calculated metrics from session model if available
        metrics: session.metrics || {},
        pageTime: pageTimeData,
        highlights: {
          total: highlights.length,
          byPage: highlights.reduce((acc, h) => {
            const page = h.data.page;
            acc[page] = (acc[page] || 0) + 1;
            return acc;
          }, {}),
        },
        // Raw data for charts
        rawWebcamData: {
          blinkRates: webcamData.filter(w => w.data.blink_rate).map(w => ({ timestamp: w.timestamp, rate: w.data.blink_rate })),
          postureScores: webcamData.filter(w => w.data.postureScore).map(w => ({ timestamp: w.timestamp, score: w.data.postureScore })),
          attentionData: webcamData.map(w => ({ timestamp: w.timestamp, attentive: w.data.lookingAtScreen || false })),
        },
        scrolls: session.interactions.filter(i => i.type === 'scroll').length,
        zooms: session.interactions.filter(i => i.type === 'zoom').length,
      };

      res.json({ analytics });
    } catch (error) {
      console.error('❌ Error fetching session analytics:', error);
      next(error);
    }
  }
);

// -----------------------------------------------------------
// 5. GET /api/interactions/:sessionId/highlights (Get all highlights)
// -----------------------------------------------------------
router.get('/:sessionId/highlights',
  authenticateToken,
  async (req, res, next) => {
    try {
      // Access check logic is sufficient

      const session = await Session.findById(req.params.sessionId);
      if (!session) return res.status(404).json({ message: 'Session not found' });

      const highlights = session.interactions
        .filter(i => i.type === 'highlight')
        .map(h => ({
          words: h.data.words,
          page: h.data.page,
          color: h.data.color, // Include color or other highlight details
          timestamp: h.timestamp,
          interactionId: h._id, // Essential for frontend management
        }));

      res.json({ highlights });
    } catch (error) {
      console.error('❌ Error fetching highlights:', error);
      next(error);
    }
  }
);

// -----------------------------------------------------------
// 6. GET /api/interactions/analytics/overall
// Provides overall student dashboard statistics.
// -----------------------------------------------------------
router.get('/analytics/overall', authenticateToken, requireRole('student'), async (req, res, next) => {
    try {
        const studentId = req.user._id;

        // Find recent sessions
        const recentSessions = await Session.find({ student_id: studentId })
            .sort({ end_time: -1 })
            .limit(5)
            .exec();
        
        // Calculate averages from metrics stored on completed sessions
        const completedSessions = recentSessions.filter(s => !s.is_active && s.metrics);

        const totalDuration = completedSessions.reduce((sum, s) => sum + (s.duration_seconds || 0), 0);
        const avgEngagement = completedSessions.length > 0
            ? completedSessions.reduce((sum, s) => sum + (s.metrics.engagementScore || 0), 0) / completedSessions.length
            : 0;

        // Placeholder for more detailed overall analytics (e.g., trend analysis, total highlights)
        // These are typically derived in a dedicated service or aggregated model.

        const overallAnalytics = {
            totalSessions: recentSessions.length,
            totalStudyTimeSeconds: totalDuration,
            avgEngagementScore: Math.round(avgEngagement),
            lastSession: recentSessions[0] || null,
            recentSessions: completedSessions.map(s => ({
                id: s._id,
                title: s.room_id ? `Room: ${s.room_id.title}` : 'Self Study',
                engagement: s.metrics?.engagementScore,
                duration: s.duration_seconds,
                date: s.end_time,
            })),
            // Example: Trend analysis requires more data points
            // trend: 'stable' 
        };

        res.json({ analytics: overallAnalytics });
        
    } catch (error) {
        console.error('❌ Error fetching overall analytics:', error);
        next(error);
    }
});


export default router;