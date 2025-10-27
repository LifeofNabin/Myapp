// FILE PATH: backend/routes/interactions.js
// --- PASTE THIS ENTIRE, COMPLETE FILE ---

import express from 'express';
import Session from '../models/Session.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Your corrected POST /:sessionId route remains unchanged and correct.
router.post('/:sessionId', authenticateToken, async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { type, data } = req.body;
    const session = await Session.findById(sessionId);
    if (!session) return res.status(404).json({ success: false, message: 'Session not found' });
    if (session.student_id.toString() !== req.user.id) return res.status(403).json({ success: false, message: 'Access denied' });
    if (!session.is_active) return res.status(400).json({ success: false, message: 'Session is not active' });
    session.interactions.push({ type, data, timestamp: new Date() });
    await session.save();
    res.json({ success: true, message: 'Interaction logged successfully' });
  } catch (error) {
    console.error('❌ Error logging interaction:', error.message);
    res.status(500).json({ success: false, message: 'Failed to log interaction' });
  }
});

// Your batch route remains unchanged and correct.
router.post('/:sessionId/batch', authenticateToken, async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { interactions } = req.body;
    if (!sessionId || !Array.isArray(interactions)) return res.status(400).json({ success: false, message: 'Session ID and interactions array are required' });
    const session = await Session.findById(sessionId);
    if (!session) return res.status(404).json({ success: false, message: 'Session not found' });
    if (session.student_id.toString() !== req.user.id) return res.status(403).json({ success: false, message: 'Access denied' });
    if (!session.is_active) return res.status(400).json({ success: false, message: 'Session is not active' });
    const interactionsToAdd = interactions.map(({ type, data }) => ({ type, data, timestamp: data.timestamp || new Date() }));
    session.interactions.push(...interactionsToAdd);
    await session.save();
    res.json({ success: true, message: `${interactions.length} interactions logged successfully` });
  } catch (error) {
    console.error('❌ Error batch logging interactions:', error);
    res.status(500).json({ success: false, message: 'Failed to batch log interactions' });
  }
});

// Your GET /:sessionId route remains unchanged and correct.
router.get('/:sessionId', authenticateToken, async (req, res) => {
  try {
    const session = await Session.findById(req.params.sessionId);
    if (!session) return res.status(404).json({ success: false, message: 'Session not found' });
    if (session.student_id.toString() !== req.user.id && req.user.role !== 'teacher') return res.status(403).json({ success: false, message: 'Access denied' });
    res.json({ success: true, interactions: session.interactions });
  } catch (error) {
    console.error('❌ Error fetching interactions:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch interactions' });
  }
});

// ======================================================================
// FIX: ADDED THE MISSING ROUTE FOR OVERALL ANALYTICS
// This will resolve the 404 error when the dashboard tries to fetch stats.
// ======================================================================
router.get('/analytics/overall', authenticateToken, async (req, res) => {
  try {
    // NOTE: This is a placeholder for your real analytics logic.
    // For now, it returns a default object to prevent the 404 error.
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