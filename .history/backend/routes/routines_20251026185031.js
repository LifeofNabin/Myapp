import express from 'express';
import path from 'path';
import fs from 'fs/promises';
import Routine from '../models/Routine.js';
import Session from '../models/Session.js';
import Room from '../models/Room.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { body, validationResult } from 'express-validator';
import { generateSessionSummary, suggestOptimalStudyTime } from '../services/grokService.js';
import { sendStudyReport } from '../services/emailService.js';

const router = express.Router();

// POST /api/selfstudy/routines - Create self-study routine
router.post(
  '/routines',
  authenticateToken,
  requireRole('student'),
  [
    body('title').trim().notEmpty(),
    body('type').isIn(['weekly', 'monthly']),
    body('start_date').isISO8601(),
    body('end_date').isISO8601(),
    body('subjects').isArray({ min: 1 }),
    body('times.start').matches(/^([01]\d|2[0-3]):([0-5]\d)$/),
    body('times.end').matches(/^([01]\d|2[0-3]):([0-5]\d)$/),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { title, type, start_date, end_date, subjects, times } = req.body;

      const routine = await Routine.create({
        student_id: req.user._id,
        title,
        type,
        start_date: new Date(start_date),
        end_date: new Date(end_date),
        subjects: subjects.map(s => ({
          name: s.name,
          target_hours: s.target_hours,
          actual_hours: 0,
        })),
        times,
      });

      res.status(201).json({ message: 'Routine created successfully', routine });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/selfstudy/routines - Get all routines
router.get('/routines', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const { status } = req.query;
    const query = { student_id: req.user._id };
    if (status) query.status = status;

    const routines = await Routine.find(query).sort({ createdAt: -1 });
    res.json({ routines });
  } catch (error) {
    next(error);
  }
});

// GET /api/selfstudy/routines/:routineId - Get routine details
router.get('/routines/:routineId', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const routine = await Routine.findOne({
      _id: req.params.routineId,
      student_id: req.user._id,
    });

    if (!routine) return res.status(404).json({ message: 'Routine not found' });

    res.json({ routine });
  } catch (error) {
    next(error);
  }
});

// POST /api/selfstudy/routines/:routineId/start - Start self-study session
router.post(
  '/routines/:routineId/start',
  authenticateToken,
  requireRole('student'),
  [body('subject_name').trim().notEmpty()],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const routine = await Routine.findOne({
        _id: req.params.routineId,
        student_id: req.user._id,
      });

      if (!routine) return res.status(404).json({ message: 'Routine not found' });

      const subject = routine.subjects.find(s => s.name === req.body.subject_name);
      if (!subject) return res.status(400).json({ message: 'Subject not found in routine' });

      const activeSession = await Session.findOne({
        routine_id: routine._id,
        student_id: req.user._id,
        is_active: true,
      });

      if (activeSession) {
        return res.status(400).json({
          message: 'Active session already exists',
          sessionId: activeSession._id,
        });
      }

      const session = await Session.create({
        routine_id: routine._id,
        student_id: req.user._id,
        subject_name: req.body.subject_name,
        personal_pdfs: [],
      });

      res.status(201).json({ message: 'Self-study session started', session });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/selfstudy/routines/:routineId/session/:sessionId/upload-pdf
router.post(
  '/routines/:routineId/session/:sessionId/upload-pdf',
  authenticateToken,
  requireRole('student'),
  async (req, res, next) => {
    try {
      if (!req.files || !req.files.pdf) {
        return res.status(400).json({ message: 'No PDF file uploaded' });
      }

      const session = await Session.findOne({
        _id: req.params.sessionId,
        routine_id: req.params.routineId,
        student_id: req.user._id,
        is_active: true,
      });

      if (!session) return res.status(404).json({ message: 'Active session not found' });

      if (session.personal_pdfs.length >= 3) {
        return res.status(400).json({ message: 'Maximum 3 PDFs allowed per session' });
      }

      const pdf = req.files.pdf;
      if (!pdf.mimetype.includes('pdf')) {
        return res.status(400).json({ message: 'Only PDF files allowed' });
      }

      const uploadDir = path.join(process.cwd(), 'uploads', 'pdfs', 'personal');
      await fs.mkdir(uploadDir, { recursive: true });

      const filename = `${session._id}_${Date.now()}.pdf`;
      const filepath = path.join(uploadDir, filename);

      await pdf.mv(filepath);

      session.personal_pdfs.push({ path: filepath, name: pdf.name });
      await session.save();

      res.json({ message: 'PDF uploaded successfully', pdf: { name: pdf.name, size: pdf.size } });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/selfstudy/routines/:routineId/session/:sessionId/pdf/:pdfIndex
router.get(
  '/routines/:routineId/session/:sessionId/pdf/:pdfIndex',
  authenticateToken,
  requireRole('student'),
  async (req, res, next) => {
    try {
      const session = await Session.findOne({
        _id: req.params.sessionId,
        routine_id: req.params.routineId,
        student_id: req.user._id,
      });

      if (!session) return res.status(404).json({ message: 'Session not found' });

      const pdfIndex = parseInt(req.params.pdfIndex);
      const pdf = session.personal_pdfs[pdfIndex];

      if (!pdf) return res.status(404).json({ message: 'PDF not found' });

      res.sendFile(pdf.path);
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/selfstudy/routines/:routineId/end
router.post(
  '/routines/:routineId/end',
  authenticateToken,
  requireRole('student'),
  [body('sessionId').notEmpty()],
  async (req, res, next) => {
    try {
      const session = await Session.findOne({
        _id: req.body.sessionId,
        routine_id: req.params.routineId,
        student_id: req.user._id,
        is_active: true,
      });

      if (!session) return res.status(404).json({ message: 'Active session not found' });

      const routine = await Routine.findById(req.params.routineId);

      session.is_active = false;
      session.end_time = new Date();

      const summary = session.calculateSummary();

      const highlights = session.interactions
        .filter(i => i.type === 'highlight')
        .flatMap(i => i.data.words || []);

      const aiSummary = await generateSessionSummary({
        duration: summary.total_duration,
        pages_visited: summary.pages_visited.length,
        total_highlights: summary.total_highlights,
        presence_percentage: summary.presence_percentage,
        avg_blink_rate: summary.avg_blink_rate,
        highlight_words: highlights,
      });

      session.summary.ai_summary = aiSummary;
      await session.save();

      const durationHours = summary.total_duration / 60;
      routine.updateSubjectHours(session.subject_name, durationHours);
      await routine.save();

      res.json({
        message: 'Session ended successfully',
        summary: session.summary,
        routineProgress: routine.progress,
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/selfstudy/routines/:routineId/report
router.get('/routines/:routineId/report', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const routine = await Routine.findOne({
      _id: req.params.routineId,
      student_id: req.user._id,
    });

    if (!routine) return res.status(404).json({ message: 'Routine not found' });

    const sessions = await Session.find({
      routine_id: routine._id,
      is_active: false,
    }).sort({ start_time: -1 });

    const report = {
      routine: {
        title: routine.title,
        type: routine.type,
        start_date: routine.start_date,
        end_date: routine.end_date,
        status: routine.status,
        progress: routine.progress,
      },
      subjects: routine.subjects.map(s => ({
        name: s.name,
        target_hours: s.target_hours,
        actual_hours: s.actual_hours,
        progress: routine.getSubjectProgress(s.name),
      })),
      sessions: sessions.map(s => ({
        id: s._id,
        subject: s.subject_name,
        duration: s.summary?.total_duration || 0,
        start_time: s.start_time,
        end_time: s.end_time,
        summary: s.summary,
      })),
      totalSessions: sessions.length,
    };

    res.json({ report });
  } catch (error) {
    next(error);
  }
});

// POST /api/selfstudy/routines/:routineId/share
router.post(
  '/routines/:routineId/share',
  authenticateToken,
  requireRole('student'),
  [body('shareType').isIn(['email', 'room']), body('target').notEmpty()],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const routine = await Routine.findOne({
        _id: req.params.routineId,
        student_id: req.user._id,
      });

      if (!routine) return res.status(404).json({ message: 'Routine not found' });

      const sessions = await Session.find({ routine_id: routine._id, is_active: false });

      const reportData = {
        title: routine.title,
        duration: sessions.reduce((sum, s) => sum + (s.summary?.total_duration || 0), 0),
        pages_visited: sessions.reduce((sum, s) => sum + (s.summary?.pages_visited?.length || 0), 0),
        total_highlights: sessions.reduce((sum, s) => sum + (s.summary?.total_highlights || 0), 0),
        presence_percentage: Math.round(
          sessions.reduce((sum, s) => sum + (s.summary?.presence_percentage || 0), 0) / sessions.length
        ),
        ai_summary: sessions[0]?.summary?.ai_summary || 'No summary available',
      };

      if (req.body.shareType === 'email') {
        await sendStudyReport(req.body.target, req.user.name, reportData);
      } else {
        const room = await Room.findById(req.body.target);
        if (!room) return res.status(404).json({ message: 'Room not found' });

        if (!room.isStudentAllowed(req.user._id)) {
          return res.status(403).json({ message: 'Not a member of this room' });
        }

        room.reports.push({
          student_id: req.user._id,
          routine_id: routine._id,
          shared_at: new Date(),
          data: reportData,
        });
        await room.save();
      }

      res.json({ message: 'Report shared successfully' });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/selfstudy/suggest-times
router.get('/suggest-times', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const pastRoutines = await Routine.find({
      student_id: req.user._id,
      status: { $in: ['completed', 'active'] },
    })
      .sort({ createdAt: -1 })
      .limit(5);

    if (pastRoutines.length === 0) {
      return res.json({
        suggestion: 'Start with 2-hour sessions during your most alert hours, typically morning or early evening.',
      });
    }

    const routineHistory = pastRoutines.map(r => ({
      subjects: r.subjects.map(s => s.name),
      start_time: r.times.start,
      end_time: r.times.end,
      completion: r.progress,
    }));

    const suggestion = await suggestStudyTimes(routineHistory);

    res.json({ suggestion });
  } catch (error) {
    next(error);
  }
});

export default router;
