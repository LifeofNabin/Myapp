import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line, Bar, Doughnut, Pie } from 'react-chartjs-2';
import { TrendingUp, Clock, Eye, Activity, BookOpen, Target, Zap, AlertCircle, Download, ArrowLeft } from 'lucide-react';

ChartJS.register(
  CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, ArcElement, Title, Tooltip, Legend, Filler
);

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5001';

const Analytics = ({ type = 'student', onBack }) => {
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('30');
  const [overview, setOverview] = useState(null);
  const [trends, setTrends] = useState(null);
  const [studyPatterns, setStudyPatterns] = useState(null);
  const [engagementAnalysis, setEngagementAnalysis] = useState(null);
  const [healthReport, setHealthReport] = useState(null);
  const [productivityScore, setProductivityScore] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchAnalytics();
  }, [period]);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const config = { headers: { Authorization: `Bearer ${token}` } };

      // ✅ FIXED: Use correct endpoint
      const [overviewRes, trendsRes, patternsRes, engagementRes, healthRes, productivityRes] = await Promise.all([
        axios.get(`${API_URL}/api/analytics/analytics?period=${period}`, config),
        axios.get(`${API_URL}/api/analytics/trends?period=${period}&granularity=daily`, config),
        axios.get(`${API_URL}/api/analytics/study-patterns?period=${period}`, config),
        axios.get(`${API_URL}/api/analytics/engagement-analysis?period=${period}`, config),
        axios.get(`${API_URL}/api/analytics/health-report?period=${period}`, config),
        axios.get(`${API_URL}/api/analytics/productivity-score?period=7`, config)
      ]);

      setOverview(overviewRes.data);
      setTrends(trendsRes.data.data);
      setStudyPatterns(patternsRes.data.data);
      setEngagementAnalysis(engagementRes.data.data);
      setHealthReport(healthRes.data.data);
      setProductivityScore(productivityRes.data.data);

    } catch (error) {
      console.error('Error fetching analytics:', error);
      setError(error.response?.data?.message || 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'top' }, tooltip: { mode: 'index', intersect: false } },
    scales: { y: { beginAtZero: true } }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-xl shadow-md p-8 max-w-md w-full text-center">
          <AlertCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-800 mb-2">Error Loading Analytics</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <button onClick={fetchAnalytics} className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center space-x-4">
            {onBack && (
              <button onClick={onBack} className="p-2 hover:bg-white rounded-full transition-colors">
                <ArrowLeft className="h-6 w-6 text-gray-600" />
              </button>
            )}
            <div>
              <h1 className="text-3xl font-bold text-gray-800">Analytics Dashboard</h1>
              <p className="text-gray-600 mt-1">Comprehensive study performance insights</p>
            </div>
          </div>
          <div className="flex space-x-3">
            <select 
              value={period} 
              onChange={(e) => setPeriod(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="7">Last 7 days</option>
              <option value="14">Last 14 days</option>
              <option value="30">Last 30 days</option>
              <option value="60">Last 60 days</option>
              <option value="90">Last 90 days</option>
            </select>
            <button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center space-x-2">
              <Download className="h-4 w-4" />
              <span>Export</span>
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-6 bg-white rounded-xl shadow-md p-2">
          <div className="flex space-x-2">
            {['overview', 'trends', 'engagement', 'patterns', 'health'].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 py-3 px-4 rounded-lg font-medium transition-colors ${
                  activeTab === tab
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && overview && (
          <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-6 text-white shadow-lg">
                <div className="flex items-center justify-between mb-2">
                  <Clock className="h-8 w-8 opacity-80" />
                  <span className="text-sm opacity-80">Study Time</span>
                </div>
                <p className="text-3xl font-bold">{overview.totalHours}h</p>
                <p className="text-sm opacity-80 mt-1">+{overview.thisWeek}h this week</p>
              </div>

              <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl p-6 text-white shadow-lg">
                <div className="flex items-center justify-between mb-2">
                  <TrendingUp className="h-8 w-8 opacity-80" />
                  <span className="text-sm opacity-80">Engagement</span>
                </div>
                <p className="text-3xl font-bold">{overview.avgEngagement}%</p>
                <p className="text-sm opacity-80 mt-1">Above average!</p>
              </div>

              <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl p-6 text-white shadow-lg">
                <div className="flex items-center justify-between mb-2">
                  <BookOpen className="h-8 w-8 opacity-80" />
                  <span className="text-sm opacity-80">Sessions</span>
                </div>
                <p className="text-3xl font-bold">{overview.completedSessions}</p>
                <p className="text-sm opacity-80 mt-1">{overview.streak} day streak</p>
              </div>

              <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl p-6 text-white shadow-lg">
                <div className="flex items-center justify-between mb-2">
                  <Target className="h-8 w-8 opacity-80" />
                  <span className="text-sm opacity-80">Grade</span>
                </div>
                <p className="text-3xl font-bold">{productivityScore?.grade || 'N/A'}</p>
                <p className="text-sm opacity-80 mt-1">Productivity score</p>
              </div>
            </div>

            {/* Performance Summary */}
            <div className="bg-white rounded-xl shadow-md p-6">
              <h2 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                <Zap className="h-5 w-5 mr-2 text-yellow-500" />
                Performance Summary
              </h2>
              <div className="prose prose-sm max-w-none text-gray-700 space-y-3">
                <p>
                  🎯 <strong>Excellent work!</strong> Your average engagement rate is <strong>{overview.avgEngagement}%</strong>, 
                  which shows consistent focus across study sessions.
                </p>
                <p>
                  📚 You've completed <strong>{overview.completedSessions} study sessions</strong> with 
                  a total of <strong>{overview.totalHours} hours</strong> of productive learning time.
                </p>
                <p>
                  🔥 You're on a <strong>{overview.streak}-day study streak</strong> - keep it up!
                </p>
                {productivityScore && (
                  <p>
                    🏆 Your productivity score is <strong>{productivityScore.overall_score}/100 ({productivityScore.grade})</strong>, 
                    showing {productivityScore.overall_score >= 80 ? 'excellent' : productivityScore.overall_score >= 60 ? 'good' : 'improving'} performance.
                  </p>
                )}
              </div>
            </div>

            {/* Productivity Score Breakdown */}
            {productivityScore && (
              <div className="bg-white rounded-xl shadow-md p-6">
                <h3 className="text-lg font-bold text-gray-800 mb-4">Productivity Components</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {Object.entries(productivityScore.components).map(([key, value]) => (
                    <div key={key} className="bg-gray-50 rounded-lg p-4">
                      <div className="text-sm text-gray-600 mb-1 capitalize">
                        {key.replace(/_/g, ' ')}
                      </div>
                      <div className="text-2xl font-bold text-gray-900">{value}%</div>
                      <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                        <div 
                          className={`h-2 rounded-full ${value >= 80 ? 'bg-green-500' : value >= 60 ? 'bg-blue-500' : 'bg-orange-500'}`}
                          style={{ width: `${value}%` }}
                        ></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Trends Tab */}
        {activeTab === 'trends' && trends && (
          <div className="space-y-6">
            <div className="bg-white rounded-xl shadow-md p-6">
              <h2 className="text-xl font-bold text-gray-800 mb-4">Engagement & Attention Trends</h2>
              <div className="h-96">
                <Line
                  data={{
                    labels: trends.map(t => new Date(t.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
                    datasets: [
                      {
                        label: 'Engagement %',
                        data: trends.map(t => t.avg_engagement),
                        borderColor: 'rgb(59, 130, 246)',
                        backgroundColor: 'rgba(59, 130, 246, 0.1)',
                        fill: true,
                        tension: 0.4
                      },
                      {
                        label: 'Attention %',
                        data: trends.map(t => t.avg_attention),
                        borderColor: 'rgb(16, 185, 129)',
                        backgroundColor: 'rgba(16, 185, 129, 0.1)',
                        fill: true,
                        tension: 0.4
                      }
                    ]
                  }}
                  options={chartOptions}
                />
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-md p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-4">Posture Quality Over Time</h3>
              <div className="h-80">
                <Bar
                  data={{
                    labels: trends.map(t => new Date(t.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
                    datasets: [{
                      label: 'Posture Score',
                      data: trends.map(t => t.avg_posture),
                      backgroundColor: trends.map(t => 
                        t.avg_posture >= 75 ? 'rgba(16, 185, 129, 0.6)' :
                        t.avg_posture >= 50 ? 'rgba(251, 191, 36, 0.6)' :
                        'rgba(239, 68, 68, 0.6)'
                      )
                    }]
                  }}
                  options={chartOptions}
                />
              </div>
            </div>
          </div>
        )}

        {/* Engagement Tab */}
        {activeTab === 'engagement' && engagementAnalysis && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {engagementAnalysis.engagement_distribution && (
                <div className="bg-white rounded-xl shadow-md p-6">
                  <h3 className="text-lg font-bold text-gray-800 mb-4">Engagement Distribution</h3>
                  <div className="h-80">
                    <Doughnut
                      data={{
                        labels: engagementAnalysis.engagement_distribution.map(d => d.range),
                        datasets: [{
                          data: engagementAnalysis.engagement_distribution.map(d => d.count),
                          backgroundColor: [
                            'rgba(239, 68, 68, 0.6)',
                            'rgba(251, 191, 36, 0.6)',
                            'rgba(59, 130, 246, 0.6)',
                            'rgba(16, 185, 129, 0.6)',
                            'rgba(139, 92, 246, 0.6)'
                          ]
                        }]
                      }}
                    />
                  </div>
                </div>
              )}

              {engagementAnalysis.emotion_distribution && (
                <div className="bg-white rounded-xl shadow-md p-6">
                  <h3 className="text-lg font-bold text-gray-800 mb-4">Top Emotions</h3>
                  <div className="h-80">
                    <Pie
                      data={{
                        labels: engagementAnalysis.emotion_distribution.slice(0, 6).map(e => e.emotion),
                        datasets: [{
                          data: engagementAnalysis.emotion_distribution.slice(0, 6).map(e => e.count),
                          backgroundColor: [
                            'rgba(59, 130, 246, 0.6)',
                            'rgba(16, 185, 129, 0.6)',
                            'rgba(251, 191, 36, 0.6)',
                            'rgba(239, 68, 68, 0.6)',
                            'rgba(139, 92, 246, 0.6)',
                            'rgba(236, 72, 153, 0.6)'
                          ]
                        }]
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {engagementAnalysis.peak_performance_times && (
              <div className="bg-white rounded-xl shadow-md p-6">
                <h3 className="text-lg font-bold text-gray-800 mb-4">🏆 Peak Performance Times</h3>
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                  {engagementAnalysis.peak_performance_times.map((time, i) => (
                    <div key={i} className="bg-gradient-to-br from-yellow-50 to-orange-50 rounded-lg p-4 border-2 border-yellow-200">
                      <div className="text-sm text-gray-600 mb-1">#{i + 1}</div>
                      <div className="text-xl font-bold text-gray-900">{time.time_label}</div>
                      <div className="text-sm text-gray-600 mt-2">{time.avg_engagement}% engagement</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Study Patterns Tab */}
        {activeTab === 'patterns' && studyPatterns && (
          <div className="space-y-6">
            {studyPatterns.streaks && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl p-8 text-white shadow-lg">
                  <h3 className="text-lg font-semibold mb-4 opacity-90">Current Streak</h3>
                  <div className="text-6xl font-bold mb-2">🔥 {studyPatterns.streaks.current}</div>
                  <div className="text-xl">days in a row!</div>
                </div>

                <div className="bg-gradient-to-br from-purple-500 to-pink-600 rounded-xl p-8 text-white shadow-lg">
                  <h3 className="text-lg font-semibold mb-4 opacity-90">Longest Streak</h3>
                  <div className="text-6xl font-bold mb-2">🏆 {studyPatterns.streaks.longest}</div>
                  <div className="text-xl">days record</div>
                </div>
              </div>
            )}

            {studyPatterns.by_day_of_week && (
              <div className="bg-white rounded-xl shadow-md p-6">
                <h3 className="text-lg font-bold text-gray-800 mb-4">Study Time by Day of Week</h3>
                <div className="h-80">
                  <Bar
                    data={{
                      labels: studyPatterns.by_day_of_week.map(d => d.day),
                      datasets: [{
                        label: 'Minutes Studied',
                        data: studyPatterns.by_day_of_week.map(d => d.total_time),
                        backgroundColor: 'rgba(139, 92, 246, 0.6)'
                      }]
                    }}
                    options={chartOptions}
                  />
                </div>
              </div>
            )}

            {studyPatterns.by_hour_of_day && (
              <div className="bg-white rounded-xl shadow-md p-6">
                <h3 className="text-lg font-bold text-gray-800 mb-4">Study Sessions by Hour</h3>
                <div className="h-80">
                  <Bar
                    data={{
                      labels: studyPatterns.by_hour_of_day.map(h => h.time_label),
                      datasets: [{
                        label: 'Sessions',
                        data: studyPatterns.by_hour_of_day.map(h => h.sessions),
                        backgroundColor: 'rgba(236, 72, 153, 0.6)'
                      }]
                    }}
                    options={chartOptions}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Health Tab */}
        {activeTab === 'health' && healthReport && (
          <div className="space-y-6">
            <div className="bg-gradient-to-br from-blue-500 to-cyan-600 rounded-xl p-8 text-white shadow-lg">
              <h2 className="text-2xl font-bold mb-4">Overall Health Score</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <div className="text-center">
                  <div className="text-5xl font-bold mb-2">{healthReport.overall_health_score}</div>
                  <div className="text-blue-100">Overall</div>
                </div>
                <div className="text-center">
                  <div className="text-4xl font-bold mb-2">{healthReport.scores.eye_health}</div>
                  <div className="text-blue-100">Eye Health</div>
                </div>
                <div className="text-center">
                  <div className="text-4xl font-bold mb-2">{healthReport.scores.posture_health}</div>
                  <div className="text-blue-100">Posture</div>
                </div>
                <div className="text-center">
                  <div className="text-4xl font-bold mb-2">{healthReport.scores.fatigue}</div>
                  <div className="text-blue-100">Energy</div>
                </div>
              </div>
            </div>

            {healthReport.recommendations && healthReport.recommendations.length > 0 && (
              <div className="bg-white rounded-xl shadow-md p-6">
                <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center">
                  <AlertCircle className="h-5 w-5 mr-2 text-orange-500" />
                  Health Recommendations
                </h3>
                <div className="space-y-3">
                  {healthReport.recommendations.map((rec, i) => (
                    <div key={i} className={`p-4 rounded-lg border-l-4 ${
                      rec.severity === 'high' ? 'bg-red-50 border-red-500' :
                      rec.severity === 'medium' ? 'bg-orange-50 border-orange-500' :
                      'bg-blue-50 border-blue-500'
                    }`}>
                      <p className="text-gray-800">{rec.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Analytics;