// FILE: frontend/src/components/teacher/LiveMetrics.js
// ✅ COMPLETE: Live monitoring + Historical reports + Achievements + Export

import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, Users, Activity, Eye, AlertTriangle, Download, RefreshCw, 
  BarChart3, TrendingUp, Clock, FileText, Award, Zap, BookOpen, Target,
  Calendar, PlayCircle, CheckCircle, XCircle, AlertCircle
} from 'lucide-react';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, Tooltip, Legend } from 'chart.js';
import { sessionsAPI, metricsAPI, highlightsAPI, analyticsAPI, roomsAPI } from '../../services/api';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, Tooltip, Legend);

const LiveMetrics = ({ room, onBack }) => {
  const [activeView, setActiveView] = useState('overview'); // overview, student-detail
  const [metrics, setMetrics] = useState({
    activeStudents: 0,
    avgEngagement: 0,
    totalHighlights: 0,
    alerts: 0,
    students: []
  });
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentReport, setStudentReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState('live'); // live, historical, achievements

  useEffect(() => {
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 30000);
    return () => clearInterval(interval);
  }, [room._id]);

  const fetchMetrics = async () => {
    setRefreshing(true);
    try {
      const roomResponse = await roomsAPI.getById(room._id);
      const roomData = roomResponse.data.room || roomResponse.data;
      
      let roomSessions = [];
      try {
        const sessionsResponse = await sessionsAPI.getRecent();
        roomSessions = (sessionsResponse.data || []).filter(s => s.room_id === room._id);
      } catch (err) {
        console.warn('Could not fetch sessions');
      }
      
      const activeStudents = new Set(roomSessions.filter(s => s.is_active).map(s => s.student_id)).size;
      const avgEngagement = roomSessions.length > 0 
        ? roomSessions.reduce((sum, s) => sum + (s.engagement_score || 0), 0) / roomSessions.length 
        : 0;
      
      const students = (roomData.allowed_students || []).map(student => {
        const studentId = student._id || student;
        const studentName = student.name || 'Unknown Student';
        const studentEmail = student.email || '';
        const studentSessions = roomSessions.filter(s => s.student_id?.toString() === studentId.toString());
        const activeSession = studentSessions.find(s => s.is_active);
        
        return {
          id: studentId,
          name: studentName,
          email: studentEmail,
          status: activeSession ? 'Active' : 'Inactive',
          currentEngagement: activeSession ? (activeSession.engagement_score || 0) : 0,
          totalSessions: studentSessions.length,
          totalHours: studentSessions.reduce((sum, s) => sum + (s.duration_seconds || 0), 0) / 3600,
          avgEngagement: studentSessions.length > 0 
            ? studentSessions.reduce((sum, s) => sum + (s.engagement_score || 0), 0) / studentSessions.length 
            : 0,
          lastActive: studentSessions.length > 0 
            ? studentSessions[studentSessions.length - 1].start_time 
            : null
        };
      });

      setMetrics({
        activeStudents,
        avgEngagement: Math.round(avgEngagement),
        totalHighlights: roomSessions.reduce((sum, s) => sum + (s.interactions?.filter(i => i.type === 'highlight').length || 0), 0),
        alerts: 0, // TODO: Calculate from metrics
        students
      });
    } catch (error) {
      console.error('Error fetching metrics:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const fetchStudentReport = async (student) => {
    setLoading(true);
    setSelectedStudent(student);
    setActiveView('student-detail');
    
    try {
      // Fetch all student's sessions
      const sessionsResponse = await sessionsAPI.getRecent();
      const allSessions = (sessionsResponse.data || []).filter(
        s => s.student_id?.toString() === student.id.toString() && s.room_id === room._id
      );

      if (allSessions.length === 0) {
        setStudentReport({
          student,
          hasData: false,
          sessions: [],
          summary: {
            totalSessions: 0,
            totalDuration: 0,
            avgEngagement: 0,
            totalHighlights: 0,
            status: 'No activity yet'
          }
        });
        setLoading(false);
        return;
      }

      // Calculate comprehensive metrics
      const totalDuration = allSessions.reduce((sum, s) => sum + (s.duration_seconds || 0), 0);
      const avgEngagement = allSessions.reduce((sum, s) => sum + (s.engagement_score || 0), 0) / allSessions.length;
      const totalHighlights = allSessions.reduce((sum, s) => 
        sum + (s.interactions?.filter(i => i.type === 'highlight').length || 0), 0
      );

      // Fetch detailed metrics for each session
      const sessionsWithMetrics = await Promise.all(
        allSessions.slice(0, 10).map(async (session) => {
          try {
            const metricsResponse = await metricsAPI.getBySession(session._id);
            const metrics = metricsResponse.data.data || [];
            return {
              ...session,
              metricsCount: metrics.length,
              avgPosture: metrics.length > 0 
                ? metrics.reduce((sum, m) => sum + (m.posture?.score || 0), 0) / metrics.length 
                : 0,
              distractions: metrics.filter(m => m.distraction?.detected).length
            };
          } catch (err) {
            return session;
          }
        })
      );

      // Calculate achievements
      const achievements = calculateAchievements(allSessions, totalDuration, avgEngagement);

      // Build attention timeline
      const attentionTimeline = sessionsWithMetrics.slice(0, 7).map(session => ({
        date: new Date(session.start_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        engagement: session.engagement_score || 0,
        duration: Math.round((session.duration_seconds || 0) / 60)
      }));

      // Calculate study patterns
      const studyByDay = calculateStudyByDay(allSessions);
      const studyByHour = calculateStudyByHour(allSessions);

      const report = {
        student,
        hasData: true,
        sessions: sessionsWithMetrics,
        summary: {
          totalSessions: allSessions.length,
          totalDuration: totalDuration,
          avgEngagement: Math.round(avgEngagement),
          totalHighlights: totalHighlights,
          lastActive: allSessions[allSessions.length - 1]?.start_time,
          status: allSessions.some(s => s.is_active) ? 'Currently Active' : 'Inactive',
          completionRate: Math.round((allSessions.filter(s => s.status === 'completed').length / allSessions.length) * 100) || 0
        },
        achievements,
        charts: {
          attentionTimeline,
          studyByDay,
          studyByHour
        }
      };

      setStudentReport(report);
    } catch (error) {
      console.error('Error fetching student report:', error);
      setStudentReport({
        student,
        error: true,
        message: 'Failed to fetch student report'
      });
    } finally {
      setLoading(false);
    }
  };

  const calculateAchievements = (sessions, totalDuration, avgEngagement) => {
    const achievements = [];
    const completedSessions = sessions.filter(s => s.status === 'completed').length;
    
    // Study time achievements
    const totalHours = totalDuration / 3600;
    if (totalHours >= 100) achievements.push({ icon: '🏆', title: 'Century Scholar', desc: '100+ hours studied' });
    else if (totalHours >= 50) achievements.push({ icon: '⭐', title: 'Dedicated Learner', desc: '50+ hours studied' });
    else if (totalHours >= 10) achievements.push({ icon: '📚', title: 'Getting Started', desc: '10+ hours studied' });
    
    // Engagement achievements
    if (avgEngagement >= 90) achievements.push({ icon: '🔥', title: 'Excellence', desc: '90%+ avg engagement' });
    else if (avgEngagement >= 80) achievements.push({ icon: '💪', title: 'High Performer', desc: '80%+ avg engagement' });
    
    // Session achievements
    if (completedSessions >= 50) achievements.push({ icon: '🎯', title: 'Consistency King', desc: '50+ sessions completed' });
    else if (completedSessions >= 20) achievements.push({ icon: '✅', title: 'Regular Student', desc: '20+ sessions completed' });
    
    // Calculate streak
    const streak = calculateStreak(sessions);
    if (streak >= 7) achievements.push({ icon: '⚡', title: `${streak}-Day Streak`, desc: 'Impressive consistency!' });
    
    return achievements;
  };

  const calculateStreak = (sessions) => {
    const dates = [...new Set(sessions.map(s => 
      new Date(s.start_time).toDateString()
    ))].sort((a, b) => new Date(b) - new Date(a));
    
    let streak = 0;
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    
    if (dates[0] === today || dates[0] === yesterday) {
      streak = 1;
      for (let i = 1; i < dates.length; i++) {
        const prevDate = new Date(dates[i - 1]);
        const currDate = new Date(dates[i]);
        const diffDays = Math.floor((prevDate - currDate) / 86400000);
        if (diffDays === 1) streak++;
        else break;
      }
    }
    return streak;
  };

  const calculateStudyByDay = (sessions) => {
    const byDay = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 };
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    
    sessions.forEach(s => {
      const day = days[new Date(s.start_time).getDay()];
      byDay[day] += (s.duration_seconds || 0) / 60;
    });
    
    return Object.entries(byDay).map(([day, minutes]) => ({ day, minutes: Math.round(minutes) }));
  };

  const calculateStudyByHour = (sessions) => {
    const byHour = {};
    sessions.forEach(s => {
      const hour = new Date(s.start_time).getHours();
      byHour[hour] = (byHour[hour] || 0) + 1;
    });
    return Object.entries(byHour)
      .map(([hour, count]) => ({ hour: `${hour}:00`, count }))
      .sort((a, b) => parseInt(a.hour) - parseInt(b.hour));
  };

  const exportReport = async () => {
    if (!studentReport || !studentReport.hasData) {
      alert('No data to export');
      return;
    }

    const csvContent = generateCSV(studentReport);
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${studentReport.student.name}_Report_${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const generateCSV = (report) => {
    const headers = 'Date,Duration (min),Engagement (%),Highlights,Posture,Distractions,Status\n';
    const rows = report.sessions.map(s => 
      `${new Date(s.start_time).toLocaleString()},${Math.round((s.duration_seconds || 0) / 60)},${s.engagement_score || 0},${s.interactions?.filter(i => i.type === 'highlight').length || 0},${Math.round(s.avgPosture || 0)},${s.distractions || 0},${s.status}`
    ).join('\n');
    return headers + rows;
  };

  // Student Detail View
  if (activeView === 'student-detail' && selectedStudent) {
    if (loading) {
      return (
        <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-purple-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading student report...</p>
          </div>
        </div>
      );
    }

    if (!studentReport.hasData) {
      return (
        <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 p-8">
          <div className="max-w-7xl mx-auto">
            <button onClick={() => setActiveView('overview')} className="flex items-center text-gray-600 hover:text-gray-800 mb-6">
              <ArrowLeft className="h-5 w-5 mr-2" /> Back to Room
            </button>
            <div className="bg-white rounded-xl shadow-lg p-12 text-center">
              <FileText className="h-24 w-24 text-gray-300 mx-auto mb-6" />
              <h2 className="text-2xl font-bold text-gray-800 mb-4">No Activity Yet</h2>
              <p className="text-gray-600">{selectedStudent.name} hasn't started any sessions in this room.</p>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 p-8">
        <div className="max-w-7xl mx-auto">
          <button onClick={() => setActiveView('overview')} className="flex items-center text-gray-600 hover:text-gray-800 mb-6">
            <ArrowLeft className="h-5 w-5 mr-2" /> Back to Room
          </button>

          {/* Student Header */}
          <div className="bg-white rounded-xl shadow-lg p-8 mb-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center space-x-4">
                <div className="h-20 w-20 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-full flex items-center justify-center text-white font-bold text-3xl">
                  {selectedStudent.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-gray-800">{selectedStudent.name}</h1>
                  <p className="text-gray-600">{selectedStudent.email}</p>
                  <p className="text-sm text-gray-500 mt-1">Room: {room.title}</p>
                </div>
              </div>
              <button onClick={exportReport} className="flex items-center px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg">
                <Download className="h-5 w-5 mr-2" /> Export CSV
              </button>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="bg-blue-50 rounded-lg p-4 text-center">
                <PlayCircle className="h-8 w-8 text-blue-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-blue-900">{studentReport.summary.totalSessions}</p>
                <p className="text-sm text-blue-600">Sessions</p>
              </div>
              <div className="bg-green-50 rounded-lg p-4 text-center">
                <TrendingUp className="h-8 w-8 text-green-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-green-900">{studentReport.summary.avgEngagement}%</p>
                <p className="text-sm text-green-600">Avg Engagement</p>
              </div>
              <div className="bg-purple-50 rounded-lg p-4 text-center">
                <Clock className="h-8 w-8 text-purple-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-purple-900">{Math.round(studentReport.summary.totalDuration / 3600)}h</p>
                <p className="text-sm text-purple-600">Total Time</p>
              </div>
              <div className="bg-orange-50 rounded-lg p-4 text-center">
                <BookOpen className="h-8 w-8 text-orange-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-orange-900">{studentReport.summary.totalHighlights}</p>
                <p className="text-sm text-orange-600">Highlights</p>
              </div>
              <div className="bg-pink-50 rounded-lg p-4 text-center">
                <Target className="h-8 w-8 text-pink-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-pink-900">{studentReport.summary.completionRate}%</p>
                <p className="text-sm text-pink-600">Completion</p>
              </div>
            </div>
          </div>

          {/* Achievements */}
          {studentReport.achievements.length > 0 && (
            <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
              <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                <Award className="h-6 w-6 mr-2 text-yellow-500" /> Achievements
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {studentReport.achievements.map((ach, i) => (
                  <div key={i} className="bg-gradient-to-br from-yellow-50 to-orange-50 rounded-lg p-4 text-center border-2 border-yellow-200">
                    <div className="text-4xl mb-2">{ach.icon}</div>
                    <p className="font-bold text-gray-800">{ach.title}</p>
                    <p className="text-sm text-gray-600">{ach.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-xl font-bold text-gray-800 mb-4">Engagement Trend</h3>
              <Line
                data={{
                  labels: studentReport.charts.attentionTimeline.map(d => d.date),
                  datasets: [{
                    label: 'Engagement %',
                    data: studentReport.charts.attentionTimeline.map(d => d.engagement),
                    borderColor: 'rgb(59, 130, 246)',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    tension: 0.4
                  }]
                }}
                options={{ responsive: true, maintainAspectRatio: true }}
              />
            </div>

            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-xl font-bold text-gray-800 mb-4">Study Time by Day</h3>
              <Bar
                data={{
                  labels: studentReport.charts.studyByDay.map(d => d.day),
                  datasets: [{
                    label: 'Minutes',
                    data: studentReport.charts.studyByDay.map(d => d.minutes),
                    backgroundColor: 'rgba(34, 197, 94, 0.6)'
                  }]
                }}
                options={{ responsive: true, maintainAspectRatio: true }}
              />
            </div>
          </div>

          {/* Session History */}
          <div className="bg-white rounded-xl shadow-lg p-6">
            <h3 className="text-xl font-bold text-gray-800 mb-4">Session History</h3>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Duration</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Engagement</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Highlights</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Posture</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {studentReport.sessions.map((session, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {new Date(session.start_time).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {Math.round((session.duration_seconds || 0) / 60)} min
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                          session.engagement_score >= 80 ? 'bg-green-100 text-green-800' :
                          session.engagement_score >= 60 ? 'bg-yellow-100 text-yellow-800' :
                          'bg-red-100 text-red-800'
                        }`}>
                          {session.engagement_score || 0}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {session.interactions?.filter(i => i.type === 'highlight').length || 0}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {Math.round(session.avgPosture || 0)}%
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                          session.is_active ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'
                        }`}>
                          {session.is_active ? 'Active' : 'Completed'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Main Overview
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <button onClick={onBack} className="flex items-center text-gray-600 hover:text-gray-800">
            <ArrowLeft className="h-5 w-5 mr-2" /> Back
          </button>
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-800">{room.title}</h1>
            <p className="text-gray-600">Live Monitoring Dashboard</p>
          </div>
          <button onClick={fetchMetrics} disabled={refreshing} className="flex items-center px-4 py-2 bg-white hover:bg-gray-50 rounded-lg shadow">
            <RefreshCw className={`h-5 w-5 mr-2 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-600">Active Now</h3>
              <Users className="h-8 w-8 text-blue-500" />
            </div>
            <p className="text-3xl font-bold text-gray-900">{metrics.activeStudents}</p>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-600">Avg Engagement</h3>
              <Activity className="h-8 w-8 text-green-500" />
            </div>
            <p className="text-3xl font-bold text-gray-900">{metrics.avgEngagement}%</p>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-600">Total Highlights</h3>
              <Eye className="h-8 w-8 text-purple-500" />
            </div>
            <p className="text-3xl font-bold text-gray-900">{metrics.totalHighlights}</p>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-600">Alerts</h3>
              <AlertTriangle className="h-8 w-8 text-red-500" />
            </div>
            <p className="text-3xl font-bold text-gray-900">{metrics.alerts}</p>
          </div>
        </div>

        {/* Students Table */}
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h3 className="text-xl font-bold text-gray-800 mb-4">Students</h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Student</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Sessions</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Total Hours</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Avg Engagement</th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {metrics.students.map((student) => (
                  <tr key={student.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="flex items-center">
                        <div className="h-10 w-10 bg-gradient-to-br from-purple-400 to-indigo-500 rounded-full flex items-center justify-center text-white font-semibold mr-3">
                          {student.name.charAt(0)}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-gray-900">{student.name}</div>
                          <div className="text-sm text-gray-500">{student.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        student.status === 'Active' 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {student.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {student.totalSessions}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {student.totalHours.toFixed(1)}h
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center">
                        <span className="font-medium text-sm mr-2">{Math.round(student.avgEngagement)}%</span>
                        <div className="w-16 bg-gray-200 rounded-full h-2">
                          <div 
                            className={`h-2 rounded-full ${
                              student.avgEngagement >= 80 ? 'bg-green-500' : 
                              student.avgEngagement >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                            }`}
                            style={{ width: `${student.avgEngagement}%` }}
                          ></div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button
                        onClick={() => fetchStudentReport(student)}
                        className="inline-flex items-center px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-sm font-medium rounded-lg transition-all shadow-sm"
                      >
                        <FileText className="h-4 w-4 mr-2" />
                        View Report
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveMetrics;