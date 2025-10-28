// FILE PATH: backend/routes/interactions.js
// COMPLETE AND FIXED VERSION

import express from 'express';
import Session from '../models/Session.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

/**
 * @route   POST /api/interactions/:sessionId
 * @desc    Log a single interaction (validated and added to the active session)
 * @access  Private (Student)
 */
router.post('/:sessionId', authenticateToken, async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { type, data } = req.body;

    // Validate type to prevent invalid enum errors
    const validTypes = [
      'click',
      'hover',
      'scroll',
      'input',
      'focus',
      'blur',
      'navigation',
      'page_change', // ✅ Added this to fix enum validation issue
    ];

    if (!validTypes.includes(type)) {
      return res.status(400).json({
        success: false,
        message: `Invalid interaction type: ${type}`,
      });
    }

    const session = await Session.findById(sessionId);
    if (!session)
      return res.status(404).json({ success: false, message: 'Session not found' });

    if (session.student_id.toString() !== req.user.id)
      return res.status(403).json({ success: false, message: 'Access denied' });

    if (!session.is_active)
      return res.status(400).json({ success: false, message: 'Session is not active' });

    session.interactions.push({
      type,
      data,
      timestamp: new Date(),
    });

    await session.save();

    res.json({ success: true, message: 'Interaction logged successfully' });
  } catch (error) {
    console.error('❌ Error logging interaction:', error);
    res.status(500).json({ success: false, message: 'Failed to log interaction' });
  }
});

/**
 * @route   POST /api/interactions/:sessionId/batch
 * @desc    Log multiple interactions at once (batch logging)
 * @access  Private (Student)
 */
router.post('/:sessionId/batch', authenticateToken, async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { interactions } = req.body;

    if (!sessionId || !Array.isArray(interactions))
      return res.status(400).json({
        success: false,
        message: 'Session ID and interactions array are required',
      });

    const session = await Session.findById(sessionId);
    if (!session)
      return res.status(404).json({ success: false, message: 'Session not found' });

    if (session.student_id.toString() !== req.user.id)
      return res.status(403).json({ success: false, message: 'Access denied' });

    if (!session.is_active)
      return res.status(400).json({ success: false, message: 'Session is not active' });

    const validTypes = [
      'click',
      'hover',
      'scroll',
      'input',
      'focus',
      'blur',
      'navigation',
      'page_change', // ✅ fix invalid type enum
    ];

    const interactionsToAdd = interactions
      .filter((i) => validTypes.includes(i.type))
      .map(({ type, data }) => ({
        type,
        data,
        timestamp: data?.timestamp ? new Date(data.timestamp) : new Date(),
      }));

    if (interactionsToAdd.length === 0)
      return res.status(400).json({
        success: false,
        message: 'No valid interactions to add',
      });

    session.interactions.push(...interactionsToAdd);
    await session.save();

    res.json({
      success: true,
      message: `${interactionsToAdd.length} interactions logged successfully`,
    });
  } catch (error) {
    console.error('❌ Error batch logging interactions:', error);
    res.status(500).json({ success: false, message: 'Failed to batch log interactions' });
  }
});

/**
 * @route   GET /api/interactions/:sessionId
 * @desc    Fetch all interactions for a session
 * @access  Private (Student + Teacher)
 */
router.get('/:sessionId', authenticateToken, async (req, res) => {
  try {
    const session = await Session.findById(req.params.sessionId);
    if (!session)
      return res.status(404).json({ success: false, message: 'Session not found' });

    if (
      session.student_id.toString() !== req.user.id &&
      req.user.role !== 'teacher'
    ) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    res.json({ success: true, interactions: session.interactions });
  } catch (error) {
    console.error('❌ Error fetching interactions:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch interactions' });
  }
});

/**
 * @route   GET /api/interactions/analytics/overall
 * @desc    Fetch placeholder analytics (prevents dashboard 404)
 * @access  Private (Student + Teacher)
 */
router.get('/analytics/overall', authenticateToken, async (req, res) => {
  try {
    // This is placeholder analytics for now (you can replace it later)
    const stats = {
      totalHours: 0,
      thisWeek: 0,
      avgEngagement: 0,
      completedSessions: 0,
      streak: 0,
      rank: 0,
    };

    res.json({ success: true, analytics: stats });
  } catch (error) {
    console.error('❌ Error fetching overall analytics:', error);
    res.status(500).json({ success: false, message: 'Server Error' });
  }
});

export default router;
