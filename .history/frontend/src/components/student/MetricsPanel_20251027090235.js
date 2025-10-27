/**
 * FILE PATH: frontend/src/components/student/MetricsPanel.js
 * 
 * Real-time metrics display panel with live graphs and visualizations
 * Shows engagement, attention, posture, and health metrics
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Eye,
  Activity,
  AlertCircle,
  CheckCircle,
  TrendingUp,
  TrendingDown,
  Minus,
  User,
  Smartphone,
  Clock,
  Target,
  Heart,
  Brain
} from 'lucide-react';
import './MetricsPanel.css';

/**
 * MetricsPanel Component
 */
const MetricsPanel = ({ 
  metrics, 
  analytics, 
  isProcessing,
  className = '' 
}) => {
  const [chartData, setChartData] = useState({
    engagement: [],
    attention: [],
    posture: [],
    blinkRate: []
  });

  const chartUpdateIntervalRef = useRef(null);
  const maxDataPoints = 60; // Keep last 60 data points

  /**
   * Update chart data
   */
  useEffect(() => {
    if (!isProcessing || !metrics) return;

    const updateCharts = () => {
      const timestamp = Date.now();

      setChartData(prev => ({
        engagement: [
          ...prev.engagement.slice(-maxDataPoints + 1),
          { time: timestamp, value: analytics?.engagementScore || 0 }
        ],
        attention: [
          ...prev.attention.slice(-maxDataPoints + 1),
          { time: timestamp, value: metrics.lookingAtScreen ? 100 : 0 }
        ],
        posture: [
          ...prev.posture.slice(-maxDataPoints + 1),
          { time: timestamp, value: metrics.postureScore || 0 }
        ],
        blinkRate: [
          ...prev.blinkRate.slice(-maxDataPoints + 1),
          { time: timestamp, value: analytics?.blinkRate || 0 }
        ]
      }));
    };

    // Update charts every 2 seconds
    chartUpdateIntervalRef.current = setInterval(updateCharts, 2000);

    return () => {
      if (chartUpdateIntervalRef.current) {
        clearInterval(chartUpdateIntervalRef.current);
      }
    };
  }, [isProcessing, metrics, analytics]);

  /**
   * Get status color based on score
   */
  const getStatusColor = (score) => {
    if (score >= 80) return 'success';
    if (score >= 60) return 'warning';
    return 'danger';
  };

  /**
   * Get status icon based on value
   */
  const getStatusIcon = (value, threshold = 60) => {
    if (value >= threshold) {
      return <CheckCircle className="status-icon success" />;
    }
    return <AlertCircle className="status-icon danger" />;
  };

  /**
   * Get trend icon
   */
  const getTrendIcon = (trend) => {
    if (trend === 'improving') return <TrendingUp className="trend-icon up" />;
    if (trend === 'declining') return <TrendingDown className="trend-icon down" />;
    return <Minus className="trend-icon stable" />;
  };

  /**
   * Format duration
   */
  const formatDuration = (ms) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    }
    return `${minutes}m ${seconds % 60}s`;
  };

  /**
   * Mini sparkline chart component
   */
  const MiniChart = ({ data, color = '#3b82f6' }) => {
    if (!data || data.length === 0) return null;

    const max = Math.max(...data.map(d => d.value), 1);
    const points = data.map((d, i) => {
      const x = (i / (data.length - 1)) * 100;
      const y = 100 - (d.value / max) * 100;
      return `${x},${y}`;
    }).join(' ');

    return (
      <svg className="mini-chart" viewBox="0 0 100 30" preserveAspectRatio="none">
        <polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  };

  /**
   * Metric card component
   */
  const MetricCard = ({ 
    icon: Icon, 
    label, 
    value, 
    unit = '', 
    status,
    trend,
    chart 
  }) => (
    <div className={`metric-card ${status}`}>
      <div className="metric-header">
        <Icon className="metric-icon" />
        <span className="metric-label">{label}</span>
        {trend && getTrendIcon(trend)}
      </div>
      <div className="metric-value">
        {value}
        {unit && <span className="metric-unit">{unit}</span>}
      </div>
      {chart && (
        <div className="metric-chart">
          {chart}
        </div>
      )}
    </div>
  );

  /**
   * Progress ring component
   */
  const ProgressRing = ({ value, max = 100, size = 120, strokeWidth = 8, color = '#3b82f6' }) => {
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const progress = ((value / max) * circumference);
    const offset = circumference - progress;

    return (
      <div className="progress-ring" style={{ width: size, height: size }}>
        <svg width={size} height={size}>
          {/* Background circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#e5e7eb"
            strokeWidth={strokeWidth}
          />
          {/* Progress circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </svg>
        <div className="progress-text">
          <span className="progress-value">{Math.round(value)}</span>
          <span className="progress-max">/{max}</span>
        </div>
      </div>
    );
  };

  if (!metrics && !analytics) {
    return (
      <div className={`metrics-panel ${className}`}>
        <div className="metrics-placeholder">
          <Activity className="placeholder-icon" />
          <p>Waiting for metrics data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`metrics-panel ${className}`}>
      {/* Header */}
      <div className="metrics-header">
        <h3>
          <Activity className="header-icon" />
          Real-time Metrics
        </h3>
        <div className="header-status">
          {isProcessing ? (
            <span className="status-badge processing">
              <span className="pulse-dot"></span>
              Live
            </span>
          ) : (
            <span className="status-badge inactive">Paused</span>
          )}
        </div>
      </div>

      {/* Main Engagement Score */}
      <div className="engagement-section">
        <div className="engagement-main">
          <ProgressRing 
            value={analytics?.engagementScore || 0}
            max={100}
            size={140}
            strokeWidth={10}
            color={
              analytics?.engagementScore >= 80 ? '#10b981' :
              analytics?.engagementScore >= 60 ? '#f59e0b' :
              '#ef4444'
            }
          />
          <div className="engagement-info">
            <h4>Engagement Score</h4>
            <p className={`score-status ${getStatusColor(analytics?.engagementScore || 0)}`}>
              {analytics?.engagementScore >= 80 ? 'Excellent' :
               analytics?.engagementScore >= 60 ? 'Good' :
               analytics?.engagementScore >= 40 ? 'Fair' : 'Needs Improvement'}
            </p>
          </div>
        </div>
      </div>

      {/* Quick Stats Grid */}
      <div className="quick-stats">
        <div className="stat-item">
          <User className="stat-icon" />
          <div className="stat-content">
            <span className="stat-label">Presence</span>
            <span className={`stat-value ${metrics?.faceDetected ? 'active' : 'inactive'}`}>
              {metrics?.faceDetected ? 'Detected' : 'Not Detected'}
            </span>
          </div>
          {getStatusIcon(metrics?.faceDetected ? 100 : 0)}
        </div>

        <div className="stat-item">
          <Eye className="stat-icon" />
          <div className="stat-content">
            <span className="stat-label">Attention</span>
            <span className={`stat-value ${metrics?.lookingAtScreen ? 'active' : 'inactive'}`}>
              {metrics?.lookingAtScreen ? 'Focused' : 'Looking Away'}
            </span>
          </div>
          {getStatusIcon(metrics?.lookingAtScreen ? 100 : 0)}
        </div>

        <div className="stat-item">
          <Smartphone className="stat-icon" />
          <div className="stat-content">
            <span className="stat-label">Distractions</span>
            <span className={`stat-value ${metrics?.hasPhone ? 'danger' : 'success'}`}>
              {metrics?.hasPhone ? 'Phone Detected' : 'None'}
            </span>
          </div>
          {metrics?.hasPhone ? 
            <AlertCircle className="status-icon danger" /> :
            <CheckCircle className="status-icon success" />
          }
        </div>

        <div className="stat-item">
          <Clock className="stat-icon" />
          <div className="stat-content">
            <span className="stat-label">Session Time</span>
            <span className="stat-value">
              {formatDuration(analytics?.duration || 0)}
            </span>
          </div>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="metrics-grid">
        <MetricCard
          icon={Brain}
          label="Attention Rate"
          value={Math.round(analytics?.attentionRate || 0)}
          unit="%"
          status={getStatusColor(analytics?.attentionRate || 0)}
          chart={<MiniChart data={chartData.attention} color="#3b82f6" />}
        />

        <MetricCard
          icon={Target}
          label="Posture Score"
          value={Math.round(metrics?.postureScore || 0)}
          unit="/100"
          status={getStatusColor(metrics?.postureScore || 0)}
          chart={<MiniChart data={chartData.posture} color="#10b981" />}
        />

        <MetricCard
          icon={Eye}
          label="Blink Rate"
          value={Math.round(analytics?.blinkRate || 0)}
          unit=" bpm"
          status={
            analytics?.blinkRate >= 15 && analytics?.blinkRate <= 25 ? 'success' : 'warning'
          }
          chart={<MiniChart data={chartData.blinkRate} color="#f59e0b" />}
        />

        <MetricCard
          icon={AlertCircle}
          label="Distractions"
          value={analytics?.distractionCount || 0}
          status={analytics?.distractionCount > 5 ? 'danger' : 'success'}
        />
      </div>

      {/* Health Metrics */}
      <div className="health-section">
        <h4 className="section-title">
          <Heart className="section-icon" />
          Health Metrics
        </h4>
        
        <div className="health-metrics">
          {/* Posture Details */}
          <div className="health-item">
            <div className="health-label">
              <span>Neck Angle</span>
              <span className={`health-value ${
                metrics?.neckAngle < 15 ? 'good' : 
                metrics?.neckAngle < 30 ? 'warning' : 'bad'
              }`}>
                {metrics?.neckAngle?.toFixed(1)}°
              </span>
            </div>
            <div className="health-bar">
              <div 
                className={`health-bar-fill ${
                  metrics?.neckAngle < 15 ? 'good' : 
                  metrics?.neckAngle < 30 ? 'warning' : 'bad'
                }`}
                style={{ width: `${Math.min((metrics?.neckAngle || 0) / 90 * 100, 100)}%` }}
              />
            </div>
          </div>

          <div className="health-item">
            <div className="health-label">
              <span>Back Posture</span>
              <span className={`health-value ${
                metrics?.backAngle < 10 ? 'good' : 
                metrics?.backAngle < 20 ? 'warning' : 'bad'
              }`}>
                {metrics?.backAngle?.toFixed(1)}°
              </span>
            </div>
            <div className="health-bar">
              <div 
                className={`health-bar-fill ${
                  metrics?.backAngle < 10 ? 'good' : 
                  metrics?.backAngle < 20 ? 'warning' : 'bad'
                }`}
                style={{ width: `${Math.min((metrics?.backAngle || 0) / 90 * 100, 100)}%` }}
              />
            </div>
          </div>

          <div className="health-item">
            <div className="health-label">
              <span>Eye Strain Risk</span>
              <span className={`health-value ${
                (analytics?.blinkRate || 0) >= 15 && (analytics?.blinkRate || 0) <= 25 ? 'good' : 'warning'
              }`}>
                {(analytics?.blinkRate || 0) >= 15 && (analytics?.blinkRate || 0) <= 25 ? 'Low' : 'Moderate'}
              </span>
            </div>
            <div className="health-bar">
              <div 
                className={`health-bar-fill ${
                  (analytics?.blinkRate || 0) >= 15 && (analytics?.blinkRate || 0) <= 25 ? 'good' : 'warning'
                }`}
                style={{ 
                  width: `${
                    (analytics?.blinkRate || 0) >= 15 && (analytics?.blinkRate || 0) <= 25 ? '20%' : '60%'
                  }` 
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Alerts/Recommendations */}
      {(metrics?.postureScore < 60 || metrics?.hasPhone || !metrics?.lookingAtScreen) && (
        <div className="alerts-section">
          <h4 className="section-title">
            <AlertCircle className="section-icon alert" />
            Recommendations
          </h4>
          <div className="alert-list">
            {metrics?.postureScore < 60 && (
              <div className="alert-item warning">
                <AlertCircle className="alert-icon" />
                <span>Adjust your posture - sit up straighter</span>
              </div>
            )}
            {metrics?.hasPhone && (
              <div className="alert-item danger">
                <Smartphone className="alert-icon" />
                <span>Phone detected - minimize distractions</span>
              </div>
            )}
            {!metrics?.lookingAtScreen && metrics?.faceDetected && (
              <div className="alert-item warning">
                <Eye className="alert-icon" />
                <span>Focus on the screen to improve attention</span>
              </div>
            )}
            {(analytics?.blinkRate || 0) < 15 && (
              <div className="alert-item warning">
                <Eye className="alert-icon" />
                <span>Blink more frequently to prevent eye strain</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default MetricsPanel;