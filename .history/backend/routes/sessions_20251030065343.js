// FILE PATH: backend/routes/sessions.js
// ✅ COMPLETE VERSION WITH TEACHER MONITORING & ACHIEVEMENTS

import express from 'express';
import mongoose from 'mongoose';
import Session from '../models/Session.js';
import Room from '../models/Room.js';
import Metric from '../models/Metric.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { calculateAchievements } from '../utils/achievementCalculator.js';

const router = express.Router();

// ============================================
// STUDENT ENDPOINTS
// ============================================

// Get recent sessions (for teacher monitoring and analytics)
router.get('/recent', authenticateToken, async (req, res) => {
  try {
    let query = {};
    
    // If teacher, get sessions for their rooms
    if (req.user.role === 'teacher') {
      const rooms = await Room.find({ teacher_id: req.user.id });
      const roomIds = rooms.map(r => r._id);
      query.room_id = { $in: roomIds };
    } 
    // If student, get their own sessions
    else if (req.user.role === 'student') {
      query.student_id = req.user.id;
    }
    
    const sessions = await Session.find(query)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('student_id', 'name email')
      .populate('room_id', 'title code');
      
    console.log(`✅ Found ${sessions.length} recent sessions for ${req.user.role}`);
    
    res.json(sessions);
  } catch (error) {
    console.error('❌ Error fetching recent sessions:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch recent sessions',
      error: error.message 
    });
  }
});

// Create new session
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { room_id, document_id, document_path } = req.body;
    const student_id = req.user.id;
    
    console.log('📥 Creating session:', {
      room_id,
      document_id,
      document_path,
      student_id
    });

    // Validate required fields
    if (!document_id || !document_path) {
      return res.status(400).json({ 
        success: false,
        message: 'Document ID and path are required to start a session' 
      });
    }

    // Find and automatically end any previous active session for this student
    const existingSession = await Session.findOne({
      student_id,
      is_active: true
    });

    if (existingSession) {
      console.log('⚠️ Found an orphaned active session. Automatically ending it now:', existingSession._id);
      
      existingSession.is_active = false;
      existingSession.end_time = new Date();
      existingSession.duration_seconds = Math.floor(
        (existingSession.end_time - existingSession.start_time) / 1000
      );
      
      await existingSession.save();
      console.log('✅ Orphaned session ended. Duration:', existingSession.duration_seconds, 'seconds.');
    }

    // Create new session
    const session = new Session({
      room_id,
      document_id,
      document_path,
      student_id,
      is_active: true,
      start_time: new Date(),
      interactions: [],
      metrics: {}
    });

    await session.save();
    
    console.log('✅ Session created successfully:', session._id);

    res.status(201).json({ 
      success: true,
      session: {
        _id: session._id,
        room_id: session.room_id,
        document_id: session.document_id,
        document_path: session.document_path,
        student_id: session.student_id,
        is_active: session.is_active,
        start_time: session.start_time
      }
    });
    
  } catch (error) {
    console.error('❌ Error creating session:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to create session',
      error: error.message 
    });
  }
});

// Get session by ID
router.get('/:sessionId', authenticateToken, async (req, res) => {
  try {
    const session = await Session.findById(req.params.sessionId)
      .populate('student_id', 'name email')
      .populate('room_id', 'title subject teacher_id');
    
    if (!session) {
      return res.status(404).json({ 
        success: false,
        message: 'Session not found' 
      });
    }

    // Check if user has access to this session
    if (session.student_id._id.toString() !== req.user.id && 
        req.user.role !== 'teacher') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }
    
    res.json({ 
      success: true,
      session 
    });
  } catch (error) {
    console.error('❌ Error fetching session:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch session',
      error: error.message 
    });
  }
});

// Get active session for current user
router.get('/active/current', authenticateToken, async (req, res) => {
  try {
    const session = await Session.findOne({
      student_id: req.user.id,
      is_active: true
    }).populate('room_id', 'title subject');
    
    if (!session) {
      return res.status(404).json({ 
        success: false, 
        message: 'No active session found' 
      });
    }
    
    res.json({ 
      success: true,
      session 
    });
  } catch (error) {
    console.error('❌ Error fetching active session:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch active session' 
    });
  }
});

// End session
router.patch('/:sessionId/end', authenticateToken, async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    const session = await Session.findOne({ _id: sessionId });
    
    if (!session) {
      return res.status(404).json({ 
        success: false,
        message: 'Session not found' 
      });
    }

    // Verify ownership
    if (session.student_id.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    if (!session.is_active) {
      return res.status(400).json({
        success: false,
        message: 'Session is already ended'
      });
    }
    
    session.is_active = false;
    session.end_time = new Date();
    session.duration_seconds = Math.floor(
      (session.end_time - session.start_time) / 1000
    );
    
    await session.save();
    
    console.log('✅ Session ended:', session._id, 'Duration:', session.duration_seconds);
    
    res.json({ 
      success: true,
      message: 'Session ended successfully',
      session: {
        _id: session._id,
        duration_seconds: session.duration_seconds,
        end_time: session.end_time
      }
    });
  } catch (error) {
    console.error('❌ Error ending session:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to end session',
      error: error.message 
    });
  }
});

// Get session metrics
router.get('/:sessionId/metrics', authenticateToken, async (req, res) => {
  try {
    const session = await Session.findById(req.params.sessionId);
    
    if (!session) {
      return res.status(404).json({ 
        success: false,
        message: 'Session not found' 
      });
    }

    // Calculate real-time metrics
    const webcamInteractions = session.interactions.filter(i => i.type === 'webcam');
    const pageInteractions = session.interactions.filter(i => i.type === 'page_turn');
    
    const metrics = {
      totalInteractions: session.interactions.length,
      webcamEvents: webcamInteractions.length,
      pageChanges: pageInteractions.length,
      duration: session.is_active 
        ? Math.floor((new Date() - session.start_time) / 1000)
        : session.duration_seconds,
      isActive: session.is_active,
      ...session.metrics
    };
    
    res.json({ 
      success: true,
      metrics 
    });
  } catch (error) {
    console.error('❌ Error fetching metrics:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch metrics' 
    });
  }
});

// Delete session (admin/cleanup)
router.delete('/:sessionId', authenticateToken, async (req, res) => {
  try {
    const session = await Session.findById(req.params.sessionId);
    
    if (!session) {
      return res.status(404).json({ 
        success: false,
        message: 'Session not found' 
      });
    }

    // Only student or teacher can delete
    if (session.student_id.toString() !== req.user.id && 
        req.user.role !== 'teacher') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    await Session.findByIdAndDelete(req.params.sessionId);
    
    res.json({ 
      success: true,
      message: 'Session deleted successfully' 
    });
  } catch (error) {
    console.error('❌ Error deleting session:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to delete session' 
    });
  }
});

// ============================================
// TEACHER MONITORING ENDPOINTS (NEW)
// ============================================

// ✅ Get student sessions by room (for teacher monitoring)
router.get('/room/:roomId/student/:studentId', authenticateToken, requireRole('teacher'), async (req, res) => {
  try {
    const { roomId, studentId } = req.params;
    
    // Verify teacher owns this room
    const room = await Room.findOne({ _id: roomId, teacher_id: req.user.id });
    if (!room) {
      return res.status(403).json({ 
        success: false, 
        message: 'Access denied - you do not own this room' 
      });
    }
    
    // Get all sessions for this student in this room
    const sessions = await Session.find({
      room_id: roomId,
      student_id: studentId
    })
    .sort({ start_time: -1 })
    .populate('student_id', 'name email')
    .lean();
    
    // Calculate summary statistics
    const summary = {
      totalSessions: sessions.length,
      completedSessions: sessions.filter(s => s.status === 'completed').length,
      totalDuration: sessions.reduce((sum, s) => sum + (s.duration_seconds || 0), 0),
      avgEngagement: sessions.length > 0 
        ? sessions.reduce((sum, s) => sum + (s.engagement_score || 0), 0) / sessions.length 
        : 0,
      totalHighlights: sessions.reduce((sum, s) => 
        sum + (s.interactions?.filter(i => i.type === 'highlight').length || 0), 0
      ),
      lastActive: sessions.length > 0 ? sessions[0].start_time : null,
      completionRate: sessions.length > 0
        ? Math.round((sessions.filter(s => s.status === 'completed').length / sessions.length) * 100)
        : 0
    };
    
    console.log(`✅ Found ${sessions.length} sessions for student ${studentId} in room ${roomId}`);
    
    res.json({
      success: true,
      sessions,
      summary
    });
  } catch (error) {
    console.error('❌ Error fetching student sessions:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch student sessions',
      error: error.message
    });
  }
});

// ✅ Get room summary with all students
router.get('/room/:roomId/summary', authenticateToken, requireRole('teacher'), async (req, res) => {
  try {
    const { roomId } = req.params;
    
    // Verify teacher owns this room
    const room = await Room.findOne({ _id: roomId, teacher_id: req.user.id })
      .populate('allowed_students', 'name email');
    
    if (!room) {
      return res.status(403).json({ 
        success: false, 
        message: 'Access denied - you do not own this room' 
      });
    }
    
    // Get all sessions for this room
    const sessions = await Session.find({ room_id: roomId })
      .populate('student_id', 'name email')
      .lean();
    
    // Build student summaries
    const studentSummaries = room.allowed_students.map(student => {
      const studentSessions = sessions.filter(s => 
        s.student_id._id.toString() === student._id.toString()
      );
      
      const activeSession = studentSessions.find(s => s.is_active);
      
      return {
        id: student._id,
        name: student.name,
        email: student.email,
        status: activeSession ? 'Active' : 'Inactive',
        currentEngagement: activeSession ? (activeSession.engagement_score || 0) : 0,
        totalSessions: studentSessions.length,
        totalHours: studentSessions.reduce((sum, s) => 
          sum + (s.duration_seconds || 0), 0
        ) / 3600,
        avgEngagement: studentSessions.length > 0 
          ? studentSessions.reduce((sum, s) => sum + (s.engagement_score || 0), 0) / studentSessions.length 
          : 0,
        totalHighlights: studentSessions.reduce((sum, s) => 
          sum + (s.interactions?.filter(i => i.type === 'highlight').length || 0), 0
        ),
        lastActive: studentSessions.length > 0 
          ? studentSessions[studentSessions.length - 1].start_time 
          : null
      };
    });
    
    // Overall room stats
    const roomStats = {
      activeStudents: studentSummaries.filter(s => s.status === 'Active').length,
      totalStudents: studentSummaries.length,
      avgEngagement: studentSummaries.length > 0
        ? studentSummaries.reduce((sum, s) => sum + s.avgEngagement, 0) / studentSummaries.length
        : 0,
      totalSessions: sessions.length,
      totalHighlights: studentSummaries.reduce((sum, s) => sum + s.totalHighlights, 0)
    };
    
    console.log(`✅ Room summary for ${room.title}: ${roomStats.totalStudents} students, ${roomStats.activeStudents} active`);
    
    res.json({
      success: true,
      room: {
        id: room._id,
        title: room.title,
        subject: room.subject
      },
      stats: roomStats,
      students: studentSummaries
    });
  } catch (error) {
    console.error('❌ Error fetching room summary:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch room summary',
      error: error.message
    });
  }
});

// ============================================
// ACHIEVEMENTS ENDPOINT (NEW)
// ============================================

// ✅ Get student achievements
router.get('/student/:studentId/achievements', authenticateToken, async (req, res) => {
  try {
    const { studentId } = req.params;
    
    // Verify access (student viewing own or teacher viewing their student)
    if (req.user.id !== studentId && req.user.role !== 'teacher') {
      return res.status(403).json({ 
        success: false, 
        message: 'Access denied' 
      });
    }
    
    // Get all sessions for this student
    const sessions = await Session.find({ student_id: studentId })
      .sort({ start_time: -1 })
      .lean();
    
    // Get metrics summary (if available)
    let metricsData = null;
    try {
      const metricsResponse = await Metric.aggregate([
        { $match: { user_id: mongoose.Types.ObjectId(studentId) } },
        {
          $group: {
            _id: null,
            distraction_rate: {
              $avg: { $cond: ['$distraction.detected', 1, 0] }
            }
          }
        }
      ]);
      metricsData = metricsResponse[0];
    } catch (err) {
      console.warn('⚠️ Could not fetch metrics for achievements:', err.message);
    }
    
    // Calculate achievements
    const achievements = calculateAchievements(sessions, metricsData);
    
    console.log(`✅ Calculated ${achievements.length} achievements for student ${studentId}`);
    
    res.json({
      success: true,
      count: achievements.length,
      achievements
    });
  } catch (error) {
    console.error('❌ Error calculating achievements:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to calculate achievements',
      error: error.message
    });
  }
});

export default router;