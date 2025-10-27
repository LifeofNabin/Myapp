/**
 * FILE PATH: frontend/src/utils/metricsCalculator.js
 * 
 * Calculates engagement scores and processes webcam/behavioral data
 * for real-time student monitoring and analytics
 */

/**
 * Main Metrics Calculator Class
 */
class MetricsCalculator {
  constructor() {
    // Weights for engagement score calculation
    this.weights = {
      presence: 0.25,        // Face detected on screen
      attention: 0.30,       // Looking at screen
      posture: 0.15,         // Sitting posture quality
      activity: 0.15,        // Reading/interaction activity
      consistency: 0.15      // Sustained focus over time
    };

    // Thresholds
    this.thresholds = {
      blinkRate: {
        normal: [15, 25],    // blinks per minute
        tired: [5, 15],
        stressed: [25, 40]
      },
      postureAngles: {
        good: { neck: [0, 15], back: [0, 10] },
        acceptable: { neck: [15, 30], back: [10, 20] },
        poor: { neck: [30, 90], back: [20, 90] }
      },
      attentionSpan: {
        excellent: 15,       // minutes
        good: 10,
        needsImprovement: 5
      }
    };

    // Historical data for trend analysis
    this.sessionData = {
      startTime: null,
      metrics: [],
      events: []
    };
  }

  /**
   * Initialize session tracking
   */
  startSession() {
    this.sessionData = {
      startTime: Date.now(),
      metrics: [],
      events: [],
      lastPresenceTime: Date.now(),
      attentionSpans: [],
      currentAttentionStart: Date.now()
    };
  }

  /**
   * Calculate overall engagement score (0-100)
   */
  calculateEngagementScore(currentMetrics) {
    const {
      faceDetected,
      eyeGazeOnScreen,
      postureScore,
      activityLevel,
      consistencyScore
    } = currentMetrics;

    // Calculate individual components
    const presenceScore = faceDetected ? 100 : 0;
    const attentionScore = this.calculateAttentionScore(eyeGazeOnScreen);
    const postureComponentScore = postureScore || 75; // Default if not available
    const activityScore = this.calculateActivityScore(activityLevel);
    const consistencyComponentScore = consistencyScore || 80;

    // Weighted sum
    const engagementScore = (
      presenceScore * this.weights.presence +
      attentionScore * this.weights.attention +
      postureComponentScore * this.weights.posture +
      activityScore * this.weights.activity +
      consistencyComponentScore * this.weights.consistency
    );

    return Math.round(Math.max(0, Math.min(100, engagementScore)));
  }

  /**
   * Calculate attention score based on eye gaze
   */
  calculateAttentionScore(eyeGazeData) {
    if (!eyeGazeData) return 50;

    const { lookingAtScreen, gazeDeviation, blinkRate } = eyeGazeData;

    let score = 100;

    // Reduce score if not looking at screen
    if (!lookingAtScreen) {
      score -= 40;
    }

    // Reduce score based on gaze deviation (0-1, where 0 is centered)
    if (gazeDeviation) {
      score -= gazeDeviation * 30;
    }

    // Adjust for abnormal blink rate
    if (blinkRate) {
      if (blinkRate < this.thresholds.blinkRate.tired[0]) {
        score -= 15; // Too few blinks - eye strain
      } else if (blinkRate > this.thresholds.blinkRate.stressed[1]) {
        score -= 10; // Too many blinks - stress
      }
    }

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Calculate activity score based on interactions
   */
  calculateActivityScore(activityData) {
    if (!activityData) return 70;

    const {
      pageFlips,
      scrollEvents,
      highlights,
      annotations,
      timeActive
    } = activityData;

    // Calculate interaction rate
    const interactionRate = (
      (pageFlips || 0) * 2 +
      (scrollEvents || 0) * 0.5 +
      (highlights || 0) * 5 +
      (annotations || 0) * 8
    ) / (timeActive || 1); // per minute

    // Score based on interaction rate
    let score = 70; // Base score

    if (interactionRate > 0.5 && interactionRate < 3) {
      score = 90; // Ideal engagement
    } else if (interactionRate >= 3) {
      score = 75; // Too much activity - might be unfocused
    } else if (interactionRate < 0.2) {
      score = 50; // Too little activity
    }

    return score;
  }

  /**
   * Analyze posture quality
   */
  analyzePosture(landmarks) {
    if (!landmarks || !landmarks.pose) {
      return {
        score: 75,
        status: 'unknown',
        recommendations: []
      };
    }

    const { pose } = landmarks;
    
    // Calculate angles (simplified - you'd use actual landmark positions)
    const neckAngle = this.calculateNeckAngle(pose);
    const backAngle = this.calculateBackAngle(pose);
    const shoulderAlignment = this.calculateShoulderAlignment(pose);

    // Determine posture quality
    let score = 100;
    let status = 'excellent';
    const recommendations = [];

    // Check neck angle
    if (neckAngle > this.thresholds.postureAngles.poor.neck[0]) {
      score -= 30;
      status = 'poor';
      recommendations.push('Adjust screen height - neck too bent');
    } else if (neckAngle > this.thresholds.postureAngles.acceptable.neck[0]) {
      score -= 15;
      status = 'acceptable';
      recommendations.push('Try to keep head more upright');
    }

    // Check back angle
    if (backAngle > this.thresholds.postureAngles.poor.back[0]) {
      score -= 25;
      status = 'poor';
      recommendations.push('Sit up straighter - back slouching');
    } else if (backAngle > this.thresholds.postureAngles.acceptable.back[0]) {
      score -= 10;
      recommendations.push('Improve back support');
    }

    // Check shoulder alignment
    if (shoulderAlignment < 0.8) {
      score -= 15;
      recommendations.push('Balance shoulder position');
    }

    return {
      score: Math.max(0, score),
      status,
      neckAngle,
      backAngle,
      shoulderAlignment,
      recommendations
    };
  }

  /**
   * Calculate neck angle from pose landmarks
   */
  calculateNeckAngle(pose) {
    // Simplified calculation - use actual landmark positions
    // Points: nose, neck, shoulder midpoint
    if (!pose.nose || !pose.neck || !pose.shoulders) return 10;

    const dx = pose.nose.x - pose.neck.x;
    const dy = pose.nose.y - pose.neck.y;
    
    return Math.abs(Math.atan2(dy, dx) * (180 / Math.PI));
  }

  /**
   * Calculate back angle from pose landmarks
   */
  calculateBackAngle(pose) {
    // Simplified - would use shoulder, hip alignment
    if (!pose.shoulders || !pose.hips) return 5;

    const dx = pose.shoulders.x - pose.hips.x;
    const dy = pose.shoulders.y - pose.hips.y;
    
    return Math.abs(Math.atan2(dx, dy) * (180 / Math.PI) - 90);
  }

  /**
   * Calculate shoulder alignment
   */
  calculateShoulderAlignment(pose) {
    if (!pose.leftShoulder || !pose.rightShoulder) return 1;

    const heightDiff = Math.abs(
      pose.leftShoulder.y - pose.rightShoulder.y
    );
    
    // Normalize (0-1, where 1 is perfectly aligned)
    return Math.max(0, 1 - heightDiff * 2);
  }

  /**
   * Analyze eye strain indicators
   */
  analyzeEyeStrain(eyeData, duration) {
    const {
      blinkRate,
      blinkDuration,
      eyeAspectRatio,
      gazeStability
    } = eyeData;

    let strainLevel = 0; // 0-100, where 100 is severe strain
    const indicators = [];
    const recommendations = [];

    // Check blink rate
    if (blinkRate < this.thresholds.blinkRate.tired[0]) {
      strainLevel += 30;
      indicators.push('Low blink rate detected');
      recommendations.push('Take a break and blink more frequently');
    }

    // Check sustained focus time
    const focusMinutes = duration / 60000;
    if (focusMinutes > 20) {
      strainLevel += 20;
      indicators.push('Prolonged screen time without break');
      recommendations.push('Follow 20-20-20 rule: Every 20 minutes, look at something 20 feet away for 20 seconds');
    }

    // Check eye aspect ratio (indicates eye openness)
    if (eyeAspectRatio && eyeAspectRatio < 0.2) {
      strainLevel += 15;
      indicators.push('Eyes appear strained or tired');
      recommendations.push('Rest your eyes for a few minutes');
    }

    // Check gaze stability (excessive movement)
    if (gazeStability && gazeStability < 0.6) {
      strainLevel += 15;
      indicators.push('Unstable gaze pattern');
      recommendations.push('Adjust screen brightness and distance');
    }

    return {
      strainLevel: Math.min(100, strainLevel),
      severity: strainLevel > 60 ? 'high' : strainLevel > 30 ? 'moderate' : 'low',
      indicators,
      recommendations,
      needsBreak: strainLevel > 50
    };
  }

  /**
   * Detect distraction events
   */
  detectDistraction(currentFrame, previousFrame) {
    const distractions = [];
    let distractionScore = 0;

    // Face disappeared
    if (previousFrame?.faceDetected && !currentFrame.faceDetected) {
      distractions.push({
        type: 'absence',
        severity: 'high',
        message: 'Student left the frame'
      });
      distractionScore += 40;
    }

    // Looking away
    if (currentFrame.faceDetected && !currentFrame.lookingAtScreen) {
      distractions.push({
        type: 'attention',
        severity: 'medium',
        message: 'Looking away from screen'
      });
      distractionScore += 20;
    }

    // Phone detected
    if (currentFrame.objectsDetected?.includes('phone')) {
      distractions.push({
        type: 'device',
        severity: 'high',
        message: 'Phone detected in frame'
      });
      distractionScore += 35;
    }

    // Multiple people detected
    if (currentFrame.faceCount && currentFrame.faceCount > 1) {
      distractions.push({
        type: 'people',
        severity: 'medium',
        message: 'Multiple people detected'
      });
      distractionScore += 25;
    }

    // Unusual head movement
    if (this.detectExcessiveMovement(currentFrame, previousFrame)) {
      distractions.push({
        type: 'movement',
        severity: 'low',
        message: 'Excessive movement detected'
      });
      distractionScore += 10;
    }

    return {
      distractions,
      distractionScore: Math.min(100, distractionScore),
      isDistracted: distractionScore > 20
    };
  }

  /**
   * Detect excessive movement
   */
  detectExcessiveMovement(current, previous) {
    if (!current?.facePosition || !previous?.facePosition) return false;

    const dx = current.facePosition.x - previous.facePosition.x;
    const dy = current.facePosition.y - previous.facePosition.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    return distance > 50; // Threshold for excessive movement
  }

  /**
   * Track attention spans
   */
  updateAttentionSpan(isAttentive) {
    const now = Date.now();
    
    if (isAttentive) {
      if (!this.sessionData.currentAttentionStart) {
        this.sessionData.currentAttentionStart = now;
      }
    } else {
      if (this.sessionData.currentAttentionStart) {
        const spanDuration = now - this.sessionData.currentAttentionStart;
        this.sessionData.attentionSpans.push({
          start: this.sessionData.currentAttentionStart,
          end: now,
          duration: spanDuration
        });
        this.sessionData.currentAttentionStart = null;
      }
    }
  }

  /**
   * Calculate consistency score over time
   */
  calculateConsistencyScore() {
    if (this.sessionData.metrics.length < 10) return 80;

    const recentMetrics = this.sessionData.metrics.slice(-20);
    const engagementScores = recentMetrics.map(m => m.engagementScore);

    // Calculate standard deviation
    const mean = engagementScores.reduce((a, b) => a + b, 0) / engagementScores.length;
    const variance = engagementScores.reduce((sum, score) => 
      sum + Math.pow(score - mean, 2), 0) / engagementScores.length;
    const stdDev = Math.sqrt(variance);

    // Lower standard deviation = higher consistency
    const consistencyScore = Math.max(0, 100 - stdDev * 2);

    return Math.round(consistencyScore);
  }

  /**
   * Store metric for historical analysis
   */
  recordMetric(metric) {
    this.sessionData.metrics.push({
      timestamp: Date.now(),
      ...metric
    });

    // Keep only last 1000 metrics to prevent memory issues
    if (this.sessionData.metrics.length > 1000) {
      this.sessionData.metrics = this.sessionData.metrics.slice(-1000);
    }
  }

  /**
   * Generate session analytics
   */
  generateSessionAnalytics() {
    const duration = Date.now() - this.sessionData.startTime;
    const metrics = this.sessionData.metrics;

    if (metrics.length === 0) {
      return this.getDefaultAnalytics();
    }

    // Calculate averages
    const avgEngagement = this.calculateAverage(metrics, 'engagementScore');
    const avgPosture = this.calculateAverage(metrics, 'postureScore');
    const avgAttention = this.calculateAverage(metrics, 'attentionScore');

    // Count distractions
    const totalDistractions = metrics.filter(m => m.isDistracted).length;

    // Calculate focus periods
    const focusPeriods = this.calculateFocusPeriods();

    // Determine best/worst periods
    const performanceByTime = this.analyzePerformanceByTime(metrics);

    return {
      duration,
      totalMetrics: metrics.length,
      averages: {
        engagement: avgEngagement,
        posture: avgPosture,
        attention: avgAttention
      },
      distractions: {
        total: totalDistractions,
        rate: (totalDistractions / (duration / 60000)).toFixed(2), // per minute
        types: this.categorizeDistractions()
      },
      focus: {
        totalSpans: this.sessionData.attentionSpans.length,
        avgSpanDuration: this.calculateAverageSpanDuration(),
        longestSpan: this.getLongestAttentionSpan(),
        focusRate: (focusPeriods.focused / duration * 100).toFixed(1)
      },
      performance: {
        bestPeriod: performanceByTime.best,
        worstPeriod: performanceByTime.worst,
        trend: this.calculateTrend(metrics)
      },
      health: {
        eyeStrainLevel: this.calculateAverageEyeStrain(),
        postureIssues: this.identifyPostureIssues(),
        recommendedBreaks: Math.ceil(duration / 1200000) // Every 20 minutes
      }
    };
  }

  /**
   * Helper: Calculate average of a metric
   */
  calculateAverage(metrics, field) {
    const values = metrics.map(m => m[field]).filter(v => v !== undefined);
    if (values.length === 0) return 0;
    return Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  }

  /**
   * Helper: Calculate focus periods
   */
  calculateFocusPeriods() {
    let focused = 0;
    let unfocused = 0;

    this.sessionData.metrics.forEach((metric, i) => {
      if (i === 0) return;
      
      const timeDiff = metric.timestamp - this.sessionData.metrics[i - 1].timestamp;
      
      if (metric.engagementScore > 60) {
        focused += timeDiff;
      } else {
        unfocused += timeDiff;
      }
    });

    return { focused, unfocused };
  }

  /**
   * Helper: Analyze performance by time period
   */
  analyzePerformanceByTime(metrics) {
    const periodSize = 300000; // 5-minute periods
    const periods = {};

    metrics.forEach(metric => {
      const periodKey = Math.floor((metric.timestamp - this.sessionData.startTime) / periodSize);
      if (!periods[periodKey]) {
        periods[periodKey] = [];
      }
      periods[periodKey].push(metric.engagementScore);
    });

    let best = { period: 0, score: 0 };
    let worst = { period: 0, score: 100 };

    Object.entries(periods).forEach(([period, scores]) => {
      const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;
      if (avgScore > best.score) {
        best = { period: parseInt(period), score: avgScore };
      }
      if (avgScore < worst.score) {
        worst = { period: parseInt(period), score: avgScore };
      }
    });

    return {
      best: {
        timeRange: `${best.period * 5}-${(best.period + 1) * 5} minutes`,
        score: Math.round(best.score)
      },
      worst: {
        timeRange: `${worst.period * 5}-${(worst.period + 1) * 5} minutes`,
        score: Math.round(worst.score)
      }
    };
  }

  /**
   * Helper: Calculate trend (improving/declining)
   */
  calculateTrend(metrics) {
    if (metrics.length < 10) return 'stable';

    const first = metrics.slice(0, Math.floor(metrics.length / 3));
    const last = metrics.slice(-Math.floor(metrics.length / 3));

    const firstAvg = this.calculateAverage(first, 'engagementScore');
    const lastAvg = this.calculateAverage(last, 'engagementScore');

    const diff = lastAvg - firstAvg;

    if (diff > 10) return 'improving';
    if (diff < -10) return 'declining';
    return 'stable';
  }

  /**
   * Helper: Calculate average attention span duration
   */
  calculateAverageSpanDuration() {
    const spans = this.sessionData.attentionSpans;
    if (spans.length === 0) return 0;

    const totalDuration = spans.reduce((sum, span) => sum + span.duration, 0);
    return Math.round(totalDuration / spans.length / 1000); // in seconds
  }

  /**
   * Helper: Get longest attention span
   */
  getLongestAttentionSpan() {
    const spans = this.sessionData.attentionSpans;
    if (spans.length === 0) return 0;

    const longest = Math.max(...spans.map(s => s.duration));
    return Math.round(longest / 1000); // in seconds
  }

  /**
   * Helper: Calculate average eye strain
   */
  calculateAverageEyeStrain() {
    const strainLevels = this.sessionData.metrics
      .filter(m => m.eyeStrainLevel !== undefined)
      .map(m => m.eyeStrainLevel);

    if (strainLevels.length === 0) return 0;

    return Math.round(strainLevels.reduce((a, b) => a + b, 0) / strainLevels.length);
  }

  /**
   * Helper: Identify common posture issues
   */
  identifyPostureIssues() {
    const issues = {
      neckBent: 0,
      backSlumped: 0,
      shouldersUnaligned: 0
    };

    this.sessionData.metrics.forEach(metric => {
      if (metric.postureAnalysis) {
        const { recommendations } = metric.postureAnalysis;
        recommendations?.forEach(rec => {
          if (rec.includes('neck')) issues.neckBent++;
          if (rec.includes('back')) issues.backSlumped++;
          if (rec.includes('shoulder')) issues.shouldersUnaligned++;
        });
      }
    });

    return Object.entries(issues)
      .filter(([_, count]) => count > 5)
      .map(([issue, count]) => ({
        issue: issue.replace(/([A-Z])/g, ' $1').trim().toLowerCase(),
        frequency: count
      }));
  }

  /**
   * Helper: Categorize distractions
   */
  categorizeDistractions() {
    const categories = {
      absence: 0,
      attention: 0,
      device: 0,
      people: 0,
      movement: 0
    };

    this.sessionData.events
      .filter(e => e.type === 'distraction')
      .forEach(event => {
        if (categories[event.subType] !== undefined) {
          categories[event.subType]++;
        }
      });

    return categories;
  }

  /**
   * Get default analytics for empty sessions
   */
  getDefaultAnalytics() {
    return {
      duration: 0,
      totalMetrics: 0,
      averages: { engagement: 0, posture: 0, attention: 0 },
      distractions: { total: 0, rate: 0, types: {} },
      focus: { totalSpans: 0, avgSpanDuration: 0, longestSpan: 0, focusRate: 0 },
      performance: { bestPeriod: null, worstPeriod: null, trend: 'stable' },
      health: { eyeStrainLevel: 0, postureIssues: [], recommendedBreaks: 0 }
    };
  }
}

// Export singleton instance
export default new MetricsCalculator();