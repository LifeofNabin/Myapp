/**
 * FILE PATH: backend/routes/interactions.js
 * Routes for logging student interactions during sessions
 */

import express from 'express';
import Session from '../models/Session.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// FIX #1: The route is changed from '/' to '/:sessionId' to match the frontend API call.
// Log interaction to session
router.post('/:sessionId', authenticateToken, async (req, res) => {
  try {
    // FIX #2: 'sessionId' is now retrieved from the URL parameters (req.params) instead of the body.
    const { sessionId } = req.params;
    const { type, data } = req.body;

    console.log('📝 Logging interaction:', { sessionId, type });

    if (!type) {
      return res.status(400).json({
        success: false,
        message: 'Interaction type is required'
      });
    }

    // FIX #3: Added 'face_metric' to the list of valid types to accept data from the WebcamMonitor.
    const validTypes = [
      'highlight', 'scroll', 'zoom', 'page_turn', 
      'webcam', 'break_start', 'break_end', 'face_metric'
    ];

    if (!validTypes.includes(type)) {
      return res.status(400).json({
        success: false,
        message: `Invalid interaction type. Must be one of: ${validTypes.join(', ')}`
      });
    }

    const session = await Session.findById(sessionId);

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    if (session.student_id.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    if (!session.is_active) {
      return res.status(400).json({
        success: false,
        message: 'Cannot log interactions to an inactive session'
      });
    }

    // Your existing schema method call is correct.
    session.interactions.push({
        type: type,
        data: data,
        timestamp: new Date()
    });

    await session.save();

    res.json({
      success: true,
      message: 'Interaction logged successfully',
      interactionCount: session.interactions.length
    });

  } catch (error) {
    console.error('❌ Error logging interaction:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to log interaction',
      error: error.message
    });
  }
});

// Batch log interactions (for better performance)
// NOTE: I've also updated this route to match the same robust URL pattern.
router.post('/:sessionId/batch', authenticateToken, async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { interactions } = req.body;

    if (!Array.isArray(interactions)) {
      return res.status(400).json({
        success: false,
        message: 'Interactions array is required'
      });
    }

    const session = await Session.findById(sessionId);

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    if (session.student_id.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    if (!session.is_active) {
      return res.status(400).json({
        success: false,
        message: 'Session is not active'
      });
    }

    const interactionsToAdd = interactions.map(({ type, data }) => ({
        type,
        data,
        timestamp: data.timestamp || new Date()
    }));

    session.interactions.push(...interactionsToAdd);

    await session.save();

    res.json({
      success: true,
      message: `${interactions.length} interactions logged successfully`,
      interactionCount: session.interactions.length
    });

  } catch (error) {
    console.error('❌ Error batch logging interactions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to batch log interactions',
      error: error.message
    });
  }
});

// Get interactions for a session (This route is already correct)
router.get('/:sessionId', authenticateToken, async (req, res) => {
  try {
    const session = await Session.findById(req.params.sessionId);

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    if (session.student_id.toString() !== req.user.id && 
        req.user.role !== 'teacher') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    res.json({
      success: true,
      interactions: session.interactions,
      count: session.interactions.length
    });

  } catch (error) {
    console.error('❌ Error fetching interactions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch interactions'
    });
  }
});

export default router;