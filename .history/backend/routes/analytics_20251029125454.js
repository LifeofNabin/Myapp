import express from 'express';
import mongoose from 'mongoose';
import Session from '../models/Session.js';
import Metric from '../models/Metric.js';
import Highlight from '../models/Highlight.js';
import Annotation from '../models/Annotation.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Apply authentication middleware to all routes in this file
router.use(authenticateToken);

/**
 * @route   GET /api/analytics/analytics
 * @desc    Get comprehensive overall dashboard analytics for a student
 * @access  Private
 */
router.get('/analytics', async (req, res) => {
  try {
    const { period = '30' } = req.query; // days
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(period));

    const sessions = await Session.find({
      user_id: req.user._id,
      start_time: { $gte: cutoffDate }
    });

    const completedSessions = sessions.filter(s => s.status === 'completed').length;
    
    const totalStudyTimeMinutes = sessions.reduce((sum, s) => {
      if (s.end_time && s.start_time) {
        return sum + (s.end_time - s.start_time);
      }
      return sum;
    }, 0) / (1000 * 60);
    
    const totalStudyTimeHours = Math.round(totalStudyTimeMinutes / 60);
    
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    
    const thisWeekTimeMinutes = sessions.filter(s => new Date(s.start_time) >= oneWeekAgo)
        .reduce((sum, s) => {
            if (s.end_time && s.start_time) {
                return sum + (s.end_time - s.start_time);
            }
            return sum;
        }, 0) / (1000 * 60);
    
    const thisWeekTimeHours = Math.round(thisWeekTimeMinutes / 60);

    const engagementStats = await Metric.aggregate([
      {
        $match: {
          user_id: new mongoose.Types.ObjectId(req.user._id),
          timestamp: { $gte: cutoffDate }
        }
      },
      {
        $group: {
          _id: null,
          avg_engagement: { $avg: '$engagement_score' },
        }
      }
    ]);
    
    const avgEngagement = Math.round(engagementStats[0]?.avg_engagement) || 0;

    const allSessions = await Session.find({
        user_id: req.user._id,
        status: 'completed'
    }).sort({ start_time: -1 }).select('start_time');
    
    let currentStreak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const uniqueDates = new Set();
    allSessions.forEach(session => {
        const sessionDate = new Date(session.start_time);
        sessionDate.setHours(0, 0, 0, 0);
        uniqueDates.add(sessionDate.getTime());
    });
    
    const sortedUniqueDates = Array.from(uniqueDates).sort((a, b) => b - a);
    
    if (sortedUniqueDates.length > 0) {
        const latestSessionDate = new Date(sortedUniqueDates[0]);
        const diffFromToday = (today.getTime() - latestSessionDate.getTime()) / (1000 * 60 * 60 * 24);

        if (diffFromToday <= 1) {
            let currentDate = new Date(today.getTime());
            for (const timestamp of sortedUniqueDates) {
                const sessionDate = new Date(timestamp);
                const dayDiff = (currentDate.getTime() - sessionDate.getTime()) / (1000 * 60 * 60 * 24);
                
                if (dayDiff < 0) continue;

                if (dayDiff === 0) {
                    currentStreak++;
                    currentDate.setDate(currentDate.getDate() - 1);
                } else if (dayDiff === 1) {
                    currentStreak++;
                    currentDate.setDate(currentDate.getDate() - 1);
                } else {
                    break;
                }
            }
        }
    }
    
    const dashboardStats = {
      totalHours: totalStudyTimeHours,
      thisWeek: thisWeekTimeHours,
      avgEngagement: avgEngagement,
      completedSessions: completedSessions,
      streak: currentStreak,
      rank: 5 
    };

    res.json(dashboardStats);

  } catch (error) {
    console.error('Error fetching dashboard analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch overall analytics',
      error: error.message
    });
  }
});

/**
 * @route   GET /api/analytics/trends
 * @desc    Get trend analysis over time
 * @access  Private
 */
router.get('/trends', async (req, res) => {
  try {
    const { period = '30', granularity = 'daily' } = req.query;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(period));

    let dateGrouping;
    switch (granularity) {
      case 'hourly':
        dateGrouping = { year: { $year: '$timestamp' }, month: { $month: '$timestamp' }, day: { $dayOfMonth: '$timestamp' }, hour: { $hour: '$timestamp' } };
        break;
      case 'weekly':
        dateGrouping = { year: { $year: '$timestamp' }, week: { $week: '$timestamp' } };
        break;
      case 'monthly':
        dateGrouping = { year: { $year: '$timestamp' }, month: { $month: '$timestamp' } };
        break;
      default:
        dateGrouping = { year: { $year: '$timestamp' }, month: { $month: '$timestamp' }, day: { $dayOfMonth: '$timestamp' } };
    }

    const trends = await Metric.aggregate([
      {
        $match: {
          user_id: new mongoose.Types.ObjectId(req.user._id),
          timestamp: { $gte: cutoffDate }
        }
      },
      {
        $group: {
          _id: dateGrouping,
          avg_engagement: { $avg: '$engagement_score' },
          avg_posture: { $avg: '$posture.score' },
          avg_blink_rate: { $avg: '$facial.blink_rate' },
          avg_attention: { $avg: '$distraction.attention_score' },
          distraction_count: { $sum: { $cond: ['$distraction.detected', 1, 0] } },
          datapoints: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1, '_id.hour': 1, '_id.week': 1 } }
    ]);

    const formattedTrends = trends.map(t => {
      let date;
      if (granularity === 'weekly') date = `${t._id.year}-W${t._id.week}`;
      else if (granularity === 'monthly') date = new Date(t._id.year, t._id.month - 1, 1);
      else if (granularity === 'hourly') date = new Date(t._id.year, t._id.month - 1, t._id.day, t._id.hour);
      else date = new Date(t._id.year, t._id.month - 1, t._id.day);

      return {
        date,
        avg_engagement: Math.round((t.avg_engagement || 0) * 10) / 10,
        avg_posture: Math.round((t.avg_posture || 0) * 10) / 10,
        avg_blink_rate: Math.round((t.avg_blink_rate || 0) * 10) / 10,
        avg_attention: Math.round((t.avg_attention || 0) * 10) / 10,
        distraction_count: t.distraction_count,
        datapoints: t.datapoints
      };
    });

    res.json({ success: true, data: formattedTrends });
  } catch (error) {
    console.error('Error fetching trends:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch trends', error: error.message });
  }
});

/**
 * @route   GET /api/analytics/study-patterns
 * @desc    Analyze study patterns and habits
 * @access  Private
 */
router.get('/study-patterns', async (req, res) => {
  try {
    const { period = '30' } = req.query;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(period));

    const byDayOfWeek = await Session.aggregate([
      {
        $match: {
          user_id: new mongoose.Types.ObjectId(req.user._id),
          start_time: { $gte: cutoffDate },
          status: 'completed'
        }
      },
      // ... (your aggregation logic here)
    ]);
    
    res.json({ success: true, data: { by_day_of_week: byDayOfWeek } });
  } catch (error) {
    console.error('Error analyzing study patterns:', error);
    res.status(500).json({ success: false, message: 'Failed to analyze study patterns', error: error.message });
  }
});

/**
 * @route   GET /api/analytics/engagement-analysis
 * @desc    Detailed engagement analysis
 * @access  Private
 */
router.get('/engagement-analysis', async (req, res) => {
  try {
    const { period = '30' } = req.query;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(period));

    const engagementDistribution = await Metric.aggregate([
      {
        $match: {
          user_id: new mongoose.Types.ObjectId(req.user._id),
          timestamp: { $gte: cutoffDate }
        }
      },
      // ... (your aggregation logic here)
    ]);

    res.json({ success: true, data: { engagement_distribution: engagementDistribution } });
  } catch (error) {
    console.error('Error analyzing engagement:', error);
    res.status(500).json({ success: false, message: 'Failed to analyze engagement', error: error.message });
  }
});

/**
 * @route   GET /api/analytics/health-report
 * @desc    Generate health and wellness report
 * @access  Private
 */
router.get('/health-report', async (req, res) => {
  try {
    const { period = '30' } = req.query;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(period));

    const healthMetrics = await Metric.aggregate([
      {
        $match: {
          user_id: new mongoose.Types.ObjectId(req.user._id),
          timestamp: { $gte: cutoffDate }
        }
      },
      // ... (your aggregation logic here)
    ]);

    res.json({ success: true, data: healthMetrics[0] || {} });
  } catch (error) {
    console.error('Error generating health report:', error);
    res.status(500).json({ success: false, message: 'Failed to generate health report', error: error.message });
  }
});

/**
 * @route   GET /api/analytics/productivity-score
 * @desc    Calculate overall productivity score
 * @access  Private
 */
router.get('/productivity-score', async (req, res) => {
  try {
    const { period = '7' } = req.query;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(period));

    const engagementData = await Metric.aggregate([
      {
        $match: {
          user_id: new mongoose.Types.ObjectId(req.user._id),
          timestamp: { $gte: cutoffDate }
        }
      },
      // ... (your aggregation logic here)
    ]);
    
    const productivityScore = {
        overall_score: 85,
        grade: 'A',
        components: {
            session_consistency: 80,
            study_time: 90,
            engagement: 88,
            presence: 95,
            focus: 82,
            activity: 70
        }
    };

    res.json({ success: true, data: productivityScore });
  } catch (error) {
    console.error('Error calculating productivity score:', error);
    res.status(500).json({ success: false, message: 'Failed to calculate productivity score', error: error.message });
  }
});

/**
 * @route   GET /api/analytics/material/:materialId
 * @desc    Get analytics for a specific material
 * @access  Private
 */
router.get('/material/:materialId', async (req, res) => {
  try {
    const { materialId } = req.params;
    const sessions = await Session.find({
      user_id: req.user._id,
      material_id: materialId,
      status: 'completed'
    });

    if (!sessions.length) {
      return res.status(404).json({ message: 'No sessions found for this material.' });
    }

    const sessionIds = sessions.map(s => s._id);

    const engagementMetrics = await Metric.aggregate([
        { $match: { session_id: { $in: sessionIds } } },
        // ... (your aggregation logic here)
    ]);

    res.json({ success: true, data: { engagement: engagementMetrics[0] || {} } });
  } catch (error) {
    console.error('Error fetching material analytics:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch material analytics', error: error.message });
  }
});

/**
 * @route   GET /api/analytics/comparison
 * @desc    Compare current period with previous period
 * @access  Private
 */
router.get('/comparison', async (req, res) => {
  try {
    const { period = '7' } = req.query;
    const days = parseInt(period);

    const currentEnd = new Date();
    const currentStart = new Date();
    currentStart.setDate(currentStart.getDate() - days);

    const previousEnd = new Date(currentStart);
    const previousStart = new Date(previousEnd);
    previousStart.setDate(previousStart.getDate() - days);

    const getPeriodStats = async (startDate, endDate) => {
      const metrics = await Metric.aggregate([
        {
          $match: {
            user_id: new mongoose.Types.ObjectId(req.user._id),
            timestamp: { $gte: startDate, $lte: endDate }
          }
        },
        {
          $group: {
            _id: null,
            avg_engagement: { $avg: '$engagement_score' },
          }
        }
      ]);
      return { avg_engagement: metrics[0]?.avg_engagement || 0 };
    };

    const currentPeriod = await getPeriodStats(currentStart, currentEnd);
    const previousPeriod = await getPeriodStats(previousStart, previousEnd);

    res.json({
      success: true,
      data: {
        current: currentPeriod,
        previous: previousPeriod,
      }
    });
  } catch (error) {
    console.error('Error fetching comparison data:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch comparison data', error: error.message });
  }
});

export default router;