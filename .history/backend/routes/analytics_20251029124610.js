// backend/src/routes/analytics.js
import express from 'express';
import mongoose from 'mongoose';
import Session from '../models/Session.js';
import Metric from '../models/Metric.js';
import Highlight from '../models/Highlight.js';
import Annotation from '../models/Annotation.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);

/**
 * @route   GET /api/analytics/analytics
 * @desc    Get comprehensive overall dashboard analytics for a student
 * @access  Private
 */
router.get('/analytics', async (req, res) => {
  try {
    const { period = '30' } = req.query;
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
          // ✅ FIX: Added 'new' keyword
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
 */
router.get('/trends', async (req, res) => {
  try {
    const { period = '30', granularity = 'daily' } = req.query;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(period));

    let dateGrouping;
    // ... (switch case for granularity)

    const trends = await Metric.aggregate([
      {
        $match: {
          // ✅ FIX: Added 'new' keyword
          user_id: new mongoose.Types.ObjectId(req.user._id),
          timestamp: { $gte: cutoffDate }
        }
      },
      // ... (rest of the aggregation)
    ]);

    // ... (rest of the route)
    res.json({ success: true, data: trends });
  } catch (error) {
    console.error('Error fetching trends:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch trends' });
  }
});


/**
 * @route   GET /api/analytics/study-patterns
 */
router.get('/study-patterns', async (req, res) => {
  try {
    const { period = '30' } = req.query;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(period));

    const byDayOfWeek = await Session.aggregate([
      {
        $match: {
          // ✅ FIX: Added 'new' keyword
          user_id: new mongoose.Types.ObjectId(req.user._id),
          start_time: { $gte: cutoffDate },
          status: 'completed'
        }
      },
      // ... (rest of aggregation)
    ]);
    
    // ... (rest of the route logic)
    res.json({ success: true, data: { by_day_of_week: byDayOfWeek } });
  } catch (error) {
    console.error('Error analyzing study patterns:', error);
    res.status(500).json({ success: false, message: 'Failed to analyze study patterns' });
  }
});


/**
 * @route   GET /api/analytics/engagement-analysis
 */
router.get('/engagement-analysis', async (req, res) => {
  try {
    const { period = '30' } = req.query;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(period));

    const engagementDistribution = await Metric.aggregate([
      {
        $match: {
          // ✅ FIX: Added 'new' keyword
          user_id: new mongoose.Types.ObjectId(req.user._id),
          timestamp: { $gte: cutoffDate }
        }
      },
      // ... (rest of aggregation)
    ]);

    // ... (rest of the route logic)
    res.json({ success: true, data: { engagement_distribution: engagementDistribution } });
  } catch (error) {
    console.error('Error analyzing engagement:', error);
    res.status(500).json({ success: false, message: 'Failed to analyze engagement' });
  }
});

/**
 * @route   GET /api/analytics/health-report
 */
router.get('/health-report', async (req, res) => {
  try {
    const { period = '30' } = req.query;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(period));

    const healthMetrics = await Metric.aggregate([
      {
        $match: {
          // ✅ FIX: Added 'new' keyword
          user_id: new mongoose.Types.ObjectId(req.user._id),
          timestamp: { $gte: cutoffDate }
        }
      },
      // ... (rest of aggregation)
    ]);

    // ... (rest of the route logic)
     res.json({ success: true, data: healthMetrics[0] || {} });
  } catch (error) {
    console.error('Error generating health report:', error);
    res.status(500).json({ success: false, message: 'Failed to generate health report' });
  }
});


/**
 * @route   GET /api/analytics/productivity-score
 */
router.get('/productivity-score', async (req, res) => {
  try {
    const { period = '7' } = req.query;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(period));

    const engagementData = await Metric.aggregate([
      {
        $match: {
          // ✅ FIX: Added 'new' keyword
          user_id: new mongoose.Types.ObjectId(req.user._id),
          timestamp: { $gte: cutoffDate }
        }
      },
      {
        $group: {
          _id: null,
          avg_engagement: { $avg: '$engagement_score' },
          // ... (other fields)
        }
      }
    ]);

    // ... (rest of the route logic)
    res.json({ success: true, data: { score: 0 } });
  } catch (error) {
    console.error('Error calculating productivity score:', error);
    res.status(500).json({ success: false, message: 'Failed to calculate productivity score' });
  }
});


/**
 * @route   GET /api/analytics/material/:materialId
 */
router.get('/material/:materialId', async (req, res) => {
  try {
    const { materialId } = req.params;
    const sessions = await Session.find({
      user_id: req.user._id,
      material_id: materialId,
    });

    const sessionIds = sessions.map(s => s._id);

    const engagementMetrics = await Metric.aggregate([
        { $match: { session_id: { $in: sessionIds.map(id => new mongoose.Types.ObjectId(id)) } } }, // ✅ FIX: Added 'new' and mapped IDs
        // ... (rest of aggregation)
    ]);

    // ... (rest of the route logic)
    res.json({ success: true, data: { engagement: engagementMetrics[0] } });
  } catch (error) {
    console.error('Error fetching material analytics:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch material analytics' });
  }
});


/**
 * @route   GET /api/analytics/comparison
 */
router.get('/comparison', async (req, res) => {
  // ... (date logic)

  const getPeriodStats = async (startDate, endDate) => {
    const metrics = await Metric.aggregate([
      {
        $match: {
          // ✅ FIX: Added 'new' keyword
          user_id: new mongoose.Types.ObjectId(req.user._id),
          timestamp: { $gte: startDate, $lte: endDate }
        }
      },
      // ... (rest of aggregation)
    ]);
    return { avg_engagement: metrics[0]?.avg_engagement || 0 };
  };

  try {
    const currentPeriod = await getPeriodStats(/* ... */);
    const previousPeriod = await getPeriodStats(/* ... */);
    res.json({ success: true, data: { current: currentPeriod, previous: previousPeriod } });
  } catch (error) {
    console.error('Error fetching comparison data:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch comparison data' });
  }
});


export default router;