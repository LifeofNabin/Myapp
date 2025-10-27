import express from 'express';
import Session from '../models/Session.js';
import { authenticateToken } from '../middleware/auth.js';
import { categorizeHighlights, predictEngagement, suggestPassword } from '../services/grokService.js';
import { body, validationResult } from 'express-validator';

const router = express.Router();

// POST /api/ai/categorize-highlights
router.post(
  '/categorize-highlights',
  authenticateToken,
  [body('highlights').isArray({ min: 1 })],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const categorization = await categorizeHighlights(req.body.highlights);
      res.json({ categorization });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/ai/predict-engagement
router.post(
  '/predict-engagement',
  authenticateToken,
  [body('presence_percentage').isNumeric(), body('avg_blink_rate').isNumeric()],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const webcamMetrics = {
        presence_percentage: req.body.presence_percentage,
        avg_blink_rate: req.body.avg_blink_rate,
        posture_changes: req.body.posture_changes || 0,
        distractions: req.body.distractions || [],
      };

      const prediction = await predictEngagement(webcamMetrics);
      res.json({ prediction });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/ai/suggest-password
router.get('/suggest-password', (req, res) => {
  const suggestion = suggestPassword();
  res.json(suggestion);
});

// POST /api/ai/session-insights
router.post(
  '/session-insights',
  authenticateToken,
  [body('sessionId').notEmpty()],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const session = await Session.findById(req.body.sessionId);
      if (!session) return res.status(404).json({ message: 'Session not found' });

      if (req.user.role === 'student' && session.student_id !== req.user._id)
        return res.status(403).json({ message: 'Access denied' });

      const highlights = session.interactions
        .filter((i) => i.type === 'highlight')
        .flatMap((h) => h.data.words || []);

      const webcamData = session.interactions.filter((i) => i.type === 'webcam');
      const presencePercentage =
        webcamData.length > 0
          ? (webcamData.filter((w) => w.data.presence).length / webcamData.length) * 100
          : 0;

      const blinkRates = webcamData.filter((w) => w.data.blink_rate).map((w) => w.data.blink_rate);
      const avgBlinkRate = blinkRates.length > 0 ? blinkRates.reduce((a, b) => a + b, 0) / blinkRates.length : 0;

      const distractions = webcamData
        .filter((w) => w.data.objects && w.data.objects.length > 0)
        .flatMap((w) => w.data.objects);

      const insights = {
        highlightCategorization: highlights.length > 0 ? await categorizeHighlights(highlights) : 'No highlights to categorize',
        engagementPrediction:
          webcamData.length > 0
            ? await predictEngagement({
                presence_percentage: presencePercentage,
                avg_blink_rate: avgBlinkRate,
                posture_changes: 0,
                distractions,
              })
            : 'Insufficient webcam data',
      };

      res.json({ insights });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
