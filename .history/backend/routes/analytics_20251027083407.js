import express from 'express';
import mongoose from 'mongoose';
import Session from '../models/Session.js';
import Metric from '../models/Metric.js';
import Highlight from '../models/Highlight.js';
import Annotation from '../models/Annotation.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

// Apply authentication middleware to all routes
router.use(authMiddleware);

/**
 * @route   GET /api/analytics/dashboard
 * @desc    Get comprehensive dashboard analytics
 * @access  Private
 */
router.get('/dashboard', async (req, res) => {
  try {
    const { period = '30' } = req.query; // days
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(period));

    // Get session statistics
    const sessions = await Session.find({
      user_id: req.user._id,
      start_time: { $gte: cutoffDate }
    });

    const totalSessions = sessions.length;
    const completedSessions = sessions.filter(s => s.status === 'completed').length;
    const totalStudyTime = sessions.reduce((sum, s) => {
      if (s.end_time && s.start_time) {
        return sum + (s.end_time - s.start_time);
      }
      return sum;
    }, 0) / (1000 * 60); // Convert to minutes

    // Get engagement metrics
    const engagementStats = await Metric.aggregate([
      {
        $match: {
          user_id: mongoose.Types.ObjectId(req.user._id),
          timestamp: { $gte: cutoffDate }
        }
      },
      {
        $group: {
          _id: null,
          avg_engagement: { $avg: '$engagement_score' },
          avg_posture: { $avg: '$posture.score' },
          avg_blink_rate: { $avg: '$facial.blink_rate' },
          total_distractions: {
            $sum: { $cond: ['$distraction.detected', 1, 0] }
          }
        }
      }
    ]);

    // Get highlights and annotations count
    const highlightsCount = await Highlight.countDocuments({
      user_id: req.user._id,
      createdAt: { $gte: cutoffDate }
    });

    const annotationsCount = await Annotation.countDocuments({
      user_id: req.user._id,
      createdAt: { $gte: cutoffDate }
    });

    // Get most studied materials
    const topMaterials = await Session.aggregate([
      {
        $match: {
          user_id: mongoose.Types.ObjectId(req.user._id),
          start_time: { $gte: cutoffDate },
          status: 'completed'
        }
      },
      {
        $group: {
          _id: '$material_id',
          sessions: { $sum: 1 },
          total_time: {
            $sum: {
              $divide: [
                { $subtract: ['$end_time', '$start_time'] },
                60000 // Convert to minutes
              ]
            }
          }
        }
      },
      { $sort: { sessions: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'materials',
          localField: '_id',
          foreignField: '_id',
          as: 'material'
        }
      },
      { $unwind: '$material' }
    ]);

    const dashboard = {
      period: parseInt(period),
      sessions: {
        total: totalSessions,
        completed: completedSessions,
        completion_rate: totalSessions ? (completedSessions / totalSessions) * 100 : 0
      },
      study_time: {
        total_minutes: Math.round(totalStudyTime),
        avg_per_session: totalSessions ? Math.round(totalStudyTime / totalSessions) : 0,
        daily_avg: Math.round(totalStudyTime / parseInt(period))
      },
      engagement: engagementStats[0] || {
        avg_engagement: 0,
        avg_posture: 0,
        avg_blink_rate: 0,
        total_distractions: 0
      },
      activity: {
        highlights: highlightsCount,
        annotations: annotationsCount
      },
      top_materials: topMaterials.map(m => ({
        id: m._id,
        title: m.material.title,
        sessions: m.sessions,
        total_time: Math.round(m.total_time)
      }))
    };

    res.json({
      success: true,
      data: dashboard
    });

  } catch (error) {
    console.error('Error fetching dashboard analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard analytics',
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
        dateGrouping = {
          year: { $year: '$timestamp' },
          month: { $month: '$timestamp' },
          day: { $dayOfMonth: '$timestamp' },
          hour: { $hour: '$timestamp' }
        };
        break;
      case 'weekly':
        dateGrouping = {
          year: { $year: '$timestamp' },
          week: { $week: '$timestamp' }
        };
        break;
      case 'monthly':
        dateGrouping = {
          year: { $year: '$timestamp' },
          month: { $month: '$timestamp' }
        };
        break;
      default: // daily
        dateGrouping = {
          year: { $year: '$timestamp' },
          month: { $month: '$timestamp' },
          day: { $dayOfMonth: '$timestamp' }
        };
    }

    const trends = await Metric.aggregate([
      {
        $match: {
          user_id: mongoose.Types.ObjectId(req.user._id),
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
          distraction_count: {
            $sum: { $cond: ['$distraction.detected', 1, 0] }
          },
          datapoints: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1, '_id.hour': 1, '_id.week': 1 } }
    ]);

    // Format dates
    const formattedTrends = trends.map(t => {
      let date;
      if (granularity === 'weekly') {
        date = `${t._id.year}-W${t._id.week}`;
      } else if (granularity === 'monthly') {
        date = new Date(t._id.year, t._id.month - 1, 1);
      } else if (granularity === 'hourly') {
        date = new Date(t._id.year, t._id.month - 1, t._id.day, t._id.hour);
      } else {
        date = new Date(t._id.year, t._id.month - 1, t._id.day);
      }

      return {
        date,
        avg_engagement: Math.round(t.avg_engagement * 10) / 10,
        avg_posture: Math.round(t.avg_posture * 10) / 10,
        avg_blink_rate: Math.round(t.avg_blink_rate * 10) / 10,
        avg_attention: Math.round(t.avg_attention * 10) / 10,
        distraction_count: t.distraction_count,
        datapoints: t.datapoints
      };
    });

    res.json({
      success: true,
      period: parseInt(period),
      granularity,
      count: formattedTrends.length,
      data: formattedTrends
    });

  } catch (error) {
    console.error('Error fetching trends:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch trends',
      error: error.message
    });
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

    // Study time by day of week
    const byDayOfWeek = await Session.aggregate([
      {
        $match: {
          user_id: mongoose.Types.ObjectId(req.user._id),
          start_time: { $gte: cutoffDate },
          status: 'completed'
        }
      },
      {
        $group: {
          _id: { $dayOfWeek: '$start_time' },
          sessions: { $sum: 1 },
          total_time: {
            $sum: {
              $divide: [
                { $subtract: ['$end_time', '$start_time'] },
                60000
              ]
            }
          }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const formattedByDay = byDayOfWeek.map(d => ({
      day: dayNames[d._id - 1],
      sessions: d.sessions,
      total_time: Math.round(d.total_time),
      avg_session_length: Math.round(d.total_time / d.sessions)
    }));

    // Study time by hour of day
    const byHour = await Session.aggregate([
      {
        $match: {
          user_id: mongoose.Types.ObjectId(req.user._id),
          start_time: { $gte: cutoffDate },
          status: 'completed'
        }
      },
      {
        $group: {
          _id: { $hour: '$start_time' },
          sessions: { $sum: 1 },
          total_time: {
            $sum: {
              $divide: [
                { $subtract: ['$end_time', '$start_time'] },
                60000
              ]
            }
          }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    const formattedByHour = byHour.map(h => ({
      hour: h._id,
      time_label: `${h._id}:00`,
      sessions: h.sessions,
      total_time: Math.round(h.total_time)
    }));

    // Average session length over time
    const sessionLengthTrend = await Session.aggregate([
      {
        $match: {
          user_id: mongoose.Types.ObjectId(req.user._id),
          start_time: { $gte: cutoffDate },
          status: 'completed'
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$start_time' },
            month: { $month: '$start_time' },
            day: { $dayOfMonth: '$start_time' }
          },
          avg_length: {
            $avg: {
              $divide: [
                { $subtract: ['$end_time', '$start_time'] },
                60000
              ]
            }
          },
          sessions: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } }
    ]);

    const formattedLengthTrend = sessionLengthTrend.map(s => ({
      date: new Date(s._id.year, s._id.month - 1, s._id.day),
      avg_length: Math.round(s.avg_length),
      sessions: s.sessions
    }));

    // Study streak
    const allSessions = await Session.find({
      user_id: req.user._id,
      status: 'completed'
    }).sort({ start_time: 1 }).select('start_time');

    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 0;
    let lastDate = null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    allSessions.forEach(session => {
      const sessionDate = new Date(session.start_time);
      sessionDate.setHours(0, 0, 0, 0);

      if (lastDate) {
        const diffDays = (sessionDate - lastDate) / (1000 * 60 * 60 * 24);
        if (diffDays === 1) {
          tempStreak++;
        } else if (diffDays > 1) {
          tempStreak = 1;
        }
      } else {
        tempStreak = 1;
      }

      longestStreak = Math.max(longestStreak, tempStreak);
      lastDate = sessionDate;
    });

    // Check if last session was yesterday or today
    if (lastDate) {
      const diffFromToday = (today - lastDate) / (1000 * 60 * 60 * 24);
      if (diffFromToday <= 1) {
        currentStreak = tempStreak;
      }
    }

    res.json({
      success: true,
      data: {
        by_day_of_week: formattedByDay,
        by_hour_of_day: formattedByHour,
        session_length_trend: formattedLengthTrend,
        streaks: {
          current: currentStreak,
          longest: longestStreak
        }
      }
    });

  } catch (error) {
    console.error('Error analyzing study patterns:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to analyze study patterns',
      error: error.message
    });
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

    // Engagement score distribution
    const engagementDistribution = await Metric.aggregate([
      {
        $match: {
          user_id: mongoose.Types.ObjectId(req.user._id),
          timestamp: { $gte: cutoffDate }
        }
      },
      {
        $bucket: {
          groupBy: '$engagement_score',
          boundaries: [0, 20, 40, 60, 80, 100],
          default: 'other',
          output: {
            count: { $sum: 1 },
            avg_score: { $avg: '$engagement_score' }
          }
        }
      }
    ]);

    const distributionLabels = ['Very Low (0-20)', 'Low (20-40)', 'Medium (40-60)', 'Good (60-80)', 'Excellent (80-100)'];
    const formattedDistribution = engagementDistribution.map((d, index) => ({
      range: distributionLabels[index] || 'Other',
      count: d.count,
      avg_score: Math.round(d.avg_score * 10) / 10
    }));

    // Emotion distribution
    const emotionDistribution = await Metric.aggregate([
      {
        $match: {
          user_id: mongoose.Types.ObjectId(req.user._id),
          timestamp: { $gte: cutoffDate }
        }
      },
      {
        $group: {
          _id: '$facial.emotion',
          count: { $sum: 1 },
          avg_engagement: { $avg: '$engagement_score' }
        }
      },
      { $sort: { count: -1 } }
    ]);

    const formattedEmotions = emotionDistribution.map(e => ({
      emotion: e._id,
      count: e.count,
      avg_engagement: Math.round(e.avg_engagement * 10) / 10
    }));

    // Correlation between posture and engagement
    const postureCorrelation = await Metric.aggregate([
      {
        $match: {
          user_id: mongoose.Types.ObjectId(req.user._id),
          timestamp: { $gte: cutoffDate },
          'posture.score': { $gt: 0 }
        }
      },
      {
        $bucket: {
          groupBy: '$posture.score',
          boundaries: [0, 25, 50, 75, 100],
          default: 'other',
          output: {
            avg_engagement: { $avg: '$engagement_score' },
            count: { $sum: 1 }
          }
        }
      }
    ]);

    const postureLabels = ['Poor (0-25)', 'Fair (25-50)', 'Good (50-75)', 'Excellent (75-100)'];
    const formattedPosture = postureCorrelation.map((p, index) => ({
      posture_range: postureLabels[index] || 'Other',
      avg_engagement: Math.round(p.avg_engagement * 10) / 10,
      count: p.count
    }));

    // Peak performance times
    const peakTimes = await Metric.aggregate([
      {
        $match: {
          user_id: mongoose.Types.ObjectId(req.user._id),
          timestamp: { $gte: cutoffDate }
        }
      },
      {
        $group: {
          _id: { $hour: '$timestamp' },
          avg_engagement: { $avg: '$engagement_score' },
          datapoints: { $sum: 1 }
        }
      },
      { $sort: { avg_engagement: -1 } },
      { $limit: 5 }
    ]);

    const formattedPeakTimes = peakTimes.map(p => ({
      hour: p._id,
      time_label: `${p._id}:00 - ${p._id + 1}:00`,
      avg_engagement: Math.round(p.avg_engagement * 10) / 10,
      datapoints: p.datapoints
    }));

    res.json({
      success: true,
      data: {
        engagement_distribution: formattedDistribution,
        emotion_distribution: formattedEmotions,
        posture_engagement_correlation: formattedPosture,
        peak_performance_times: formattedPeakTimes
      }
    });

  } catch (error) {
    console.error('Error analyzing engagement:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to analyze engagement',
      error: error.message
    });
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
          user_id: mongoose.Types.ObjectId(req.user._id),
          timestamp: { $gte: cutoffDate }
        }
      },
      {
        $group: {
          _id: null,
          avg_blink_rate: { $avg: '$facial.blink_rate' },
          low_blink_rate_count: {
            $sum: {
              $cond: [{ $lt: ['$facial.blink_rate', 12] }, 1, 0]
            }
          },
          avg_posture: { $avg: '$posture.score' },
          poor_posture_count: {
            $sum: {
              $cond: [{ $lt: ['$posture.score', 50] }, 1, 0]
            }
          },
          avg_fatigue: { $avg: '$health.fatigue_level' },
          eye_strain_alerts: {
            $sum: {
              $cond: [
                {
                  $in: ['$health.eye_strain_risk', ['high', 'critical']]
                },
                1,
                0
              ]
            }
          },
          total_datapoints: { $sum: 1 }
        }
      }
    ]);

    if (healthMetrics.length === 0) {
      return res.json({
        success: true,
        data: null,
        message: 'No health data available for the selected period'
      });
    }

    const metrics = healthMetrics[0];

    // Calculate health scores (0-100)
    const eyeHealthScore = Math.max(0, 100 - (metrics.low_blink_rate_count / metrics.total_datapoints) * 100 - (metrics.eye_strain_alerts / metrics.total_datapoints) * 200);
    const postureHealthScore = metrics.avg_posture;
    const fatigueScore = Math.max(0, 100 - metrics.avg_fatigue);
    const overallHealthScore = (eyeHealthScore + postureHealthScore + fatigueScore) / 3;

    // Get daily health trends
    const dailyHealth = await Metric.aggregate([
      {
        $match: {
          user_id: mongoose.Types.ObjectId(req.user._id),
          timestamp: { $gte: cutoffDate }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$timestamp' },
            month: { $month: '$timestamp' },
            day: { $dayOfMonth: '$timestamp' }
          },
          avg_blink_rate: { $avg: '$facial.blink_rate' },
          avg_posture: { $avg: '$posture.score' },
          avg_fatigue: { $avg: '$health.fatigue_level' }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } }
    ]);

    const healthTrend = dailyHealth.map(d => ({
      date: new Date(d._id.year, d._id.month - 1, d._id.day),
      blink_rate: Math.round(d.avg_blink_rate * 10) / 10,
      posture: Math.round(d.avg_posture * 10) / 10,
      fatigue: Math.round(d.avg_fatigue * 10) / 10
    }));

    // Recommendations
    const recommendations = [];
    if (metrics.avg_blink_rate < 15) {
      recommendations.push({
        category: 'eye_health',
        severity: 'high',
        message: 'Your blink rate is below healthy levels. Take regular breaks and practice the 20-20-20 rule.'
      });
    }
    if (metrics.avg_posture < 60) {
      recommendations.push({
        category: 'posture',
        severity: 'medium',
        message: 'Your posture needs improvement. Adjust your sitting position and take stretching breaks.'
      });
    }
    if (metrics.avg_fatigue > 50) {
      recommendations.push({
        category: 'fatigue',
        severity: 'medium',
        message: 'You show signs of fatigue. Consider shorter study sessions with more frequent breaks.'
      });
    }
    if (metrics.eye_strain_alerts > metrics.total_datapoints * 0.1) {
      recommendations.push({
        category: 'eye_health',
        severity: 'high',
        message: 'Frequent eye strain detected. Reduce screen brightness and increase ambient lighting.'
      });
    }

    res.json({
      success: true,
      data: {
        overall_health_score: Math.round(overallHealthScore),
        scores: {
          eye_health: Math.round(eyeHealthScore),
          posture_health: Math.round(postureHealthScore),
          fatigue: Math.round(fatigueScore)
        },
        metrics: {
          avg_blink_rate: Math.round(metrics.avg_blink_rate * 10) / 10,
          healthy_blink_rate: '15-20 per minute',
          low_blink_rate_percentage: Math.round((metrics.low_blink_rate_count / metrics.total_datapoints) * 100),
          avg_posture: Math.round(metrics.avg_posture),
          poor_posture_percentage: Math.round((metrics.poor_posture_count / metrics.total_datapoints) * 100),
          avg_fatigue: Math.round(metrics.avg_fatigue),
          eye_strain_alerts: metrics.eye_strain_alerts
        },
        trend: healthTrend,
        recommendations
      }
    });

  } catch (error) {
    console.error('Error generating health report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate health report',
      error: error.message
    });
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

    // Get sessions data
    const sessions = await Session.find({
      user_id: req.user._id,
      start_time: { $gte: cutoffDate },
      status: 'completed'
    });

    const totalSessions = sessions.length;
    const totalTime = sessions.reduce((sum, s) => {
      if (s.end_time && s.start_time) {
        return sum + (s.end_time - s.start_time) / (1000 * 60);
      }
      return sum;
    }, 0);

    // Get engagement data
    const engagementData = await Metric.aggregate([
      {
        $match: {
          user_id: mongoose.Types.ObjectId(req.user._id),
          timestamp: { $gte: cutoffDate }
        }
      },
      {
        $group: {
          _id: null,
          avg_engagement: { $avg: '$engagement_score' },
          presence_rate: {
            $avg: { $cond: ['$presence.detected', 1, 0] }
          },
          distraction_rate: {
            $avg: { $cond: ['$distraction.detected', 1, 0] }
          }
        }
      }
    ]);

    // Get activity data
    const highlights = await Highlight.countDocuments({
      user_id: req.user._id,
      createdAt: { $gte: cutoffDate }
    });

    const annotations = await Annotation.countDocuments({
      user_id: req.user._id,
      createdAt: { $gte: cutoffDate }
    });

    // Calculate component scores (0-100)
    const sessionScore = Math.min(100, (totalSessions / parseInt(period)) * 20); // Target: 5 sessions per week
    const timeScore = Math.min(100, (totalTime / (parseInt(period) * 60)) * 100); // Target: 60 min/day
    const engagementScore = engagementData[0]?.avg_engagement || 0;
    const presenceScore = (engagementData[0]?.presence_rate || 0) * 100;
    const focusScore = Math.max(0, 100 - (engagementData[0]?.distraction_rate || 0) * 100);
    const activityScore = Math.min(100, ((highlights + annotations) / parseInt(period)) * 5); // Target: 20 per week

    // Weighted overall score
    const productivityScore = (
      sessionScore * 0.15 +
      timeScore * 0.20 +
      engagementScore * 0.25 +
      presenceScore * 0.15 +
      focusScore * 0.15 +
      activityScore * 0.10
    );

    // Determine grade
    let grade;
    if (productivityScore >= 90) grade = 'A+';
    else if (productivityScore >= 85) grade = 'A';
    else if (productivityScore >= 80) grade = 'A-';
    else if (productivityScore >= 75) grade = 'B+';
    else if (productivityScore >= 70) grade = 'B';
    else if (productivityScore >= 65) grade = 'B-';
    else if (productivityScore >= 60) grade = 'C+';
    else if (productivityScore >= 55) grade = 'C';
    else if (productivityScore >= 50) grade = 'C-';
    else grade = 'D';

    res.json({
      success: true,
      data: {
        overall_score: Math.round(productivityScore),
        grade,
        components: {
          session_consistency: Math.round(sessionScore),
          study_time: Math.round(timeScore),
          engagement: Math.round(engagementScore),
          presence: Math.round(presenceScore),
          focus: Math.round(focusScore),
          activity: Math.round(activityScore)
        },
        metrics: {
          total_sessions: totalSessions,
          total_time_minutes: Math.round(totalTime),
          avg_time_per_day: Math.round(totalTime / parseInt(period)),
          highlights,
          annotations,
          avg_engagement: Math.round(engagementData[0]?.avg_engagement || 0),
          presence_rate: Math.round((engagementData[0]?.presence_rate || 0) * 100),
          distraction_rate: Math.round((engagementData[0]?.distraction_rate || 0) * 100)
        }
      }
    });

  } catch (error) {
    console.error('Error calculating productivity score:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to calculate productivity score',
      error: error.message
    });
  }
});

/**
 * @route   GET /api/analytics/material/:materialId
 * @desc    Get analytics for a specific material
 * @access  Private
 */
router.get('/