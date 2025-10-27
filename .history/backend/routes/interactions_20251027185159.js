/**
 * FILE PATH: backend/routes/interactions.js
 * Routes for logging student interactions during sessions
 */

import express from 'express';
import Session from '../models/Session.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Log interaction to session
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { sessionId, type, data } = req.body;

    console.log('📝 Logging interaction:', { sessionId, type });

    // Validate required fields
    if (!sessionId) {
      return res.status(400).json({
        success: false,
        message: 'Session ID is required'
      });
    }

    if (!type) {
      return res.status(400).json({
        success: false,
        message: 'Interaction type is required'
      });
    }

    // Validate interaction type
    const validTypes = [
      'highlight', 'scroll', 'zoom', 'page_turn', 
      'webcam', 'break_start', 'break_end'
    ];

    if (!validTypes.includes(type)) {
      return res.status(400).json({
        success: false,
        message: `Invalid interaction type. Must be one of: ${validTypes.join(', ')}`
      });
    }

    // Find session
    const session = await Session.findById(sessionId);

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    // Verify session belongs to user
    if (session.student_id.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Verify session is active
    if (!session.is_active) {
      return res.status(400).json({
        success: false,
        message: 'Cannot log interactions to an inactive session'
      });
    }

    // Add interaction using schema method
    session.addInteraction(type, {
      ...data,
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
router.post('/batch', authenticateToken, async (req, res) => {
  try {
    const { sessionId, interactions } = req.body;

    if (!sessionId || !Array.isArray(interactions)) {
      return res.status(400).json({
        success: false,
        message: 'Session ID and interactions array are required'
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

    // Add all interactions
    interactions.forEach(({ type, data }) => {
      session.addInteraction(type, {
        ...data,
        timestamp: data.timestamp || new Date()
      });
    });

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

// Get interactions for a session
router.get('/:sessionId', authenticateToken, async (req, res) => {
  try {
    const session = await Session.findById(req.params.sessionId);

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    // Allow student or teacher to view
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