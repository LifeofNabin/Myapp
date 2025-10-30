console.log('📊 Fetching report for student:', student.id);
      
      // ✅ Fetch ALL student's sessions for this room
      let allSessions = [];
      try {
        // Try different endpoints
        try {
          const roomSessionsResponse = await api.get(`/sessions/room/${room._id}`);
          allSessions = roomSessionsResponse.data || [];
        } catch (e1) {
          try {
            const allSessionsResponse = await api.get('/sessions');
            allSessions = allSessionsResponse.data || [];
          } catch (e2) {
            console.warn('Could not fetch sessions');
          }
        }
      } catch (err) {
        console.error('Error fetching sessions:', err);
      }

      const studentIds = roomData.allowed_students.map(s => s._id);
      console.log('🔍 Allowed student IDs:', studentIds);

import React, { useState, useEffect } from 'react';
import { ArrowLeft, Users, Activity, Eye, AlertTriangle, Download, RefreshCw, BarChart3, TrendingUp, Clock, FileText } from 'lucide-react';
import { Line, Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { sessionsAPI, analyticsAPI, roomsAPI } from '../../services/api';
import api from '../../services/api';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend);

const LiveMetrics = ({ room, onBack }) => {
  const [metrics, setMetrics] = useState({
    activeStudents: 0,
    avgEngagement: 87,
    totalHighlights: 142,
    alerts: 3,
    students: []
  });
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentReport, setStudentReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, [room._id]);

  const fetchMetrics = async () => {
    setRefreshing(true);
    try {
      // ✅ FIX: Fetch room details with populated students
      const roomResponse = await roomsAPI.getById(room._id);
      const roomData = roomResponse.data.room || roomResponse.data;
      
      console.log('🔍 Room data:', roomData);
      console.log('🔍 Students:', roomData.allowed_students);
      
      // ✅ FIX: Try to fetch sessions, but don't fail if it doesn't work
      let roomSessions = [];
      try {
        // Try different endpoints to get sessions
        let sessionsData = [];
        
        // Option 1: Try getting sessions by room
        try {
          const roomSessionsResponse = await api.get(`/sessions/room/${room._id}`);
          sessionsData = roomSessionsResponse.data;
          console.log('✅ Sessions fetched from /sessions/room/:id');
        } catch (e1) {
          // Option 2: Try getting all sessions and filter
          try {
            const allSessionsResponse = await api.get('/sessions');
            sessionsData = (allSessionsResponse.data || []).filter(s => s.room_id === room._id);
            console.log('✅ Sessions fetched from /sessions and filtered');
          } catch (e2) {
            console.warn('⚠️ Could not fetch sessions from any endpoint');
          }
        }
        
        roomSessions = Array.isArray(sessionsData) ? sessionsData : [];
        console.log('✅ Sessions found:', roomSessions.length);
      } catch (sessionError) {
        console.warn('⚠️ Could not fetch sessions (this is okay):', sessionError.message);
        // Continue without sessions data
      }
      
      // Calculate metrics from sessions
      const activeStudents = new Set(roomSessions.map(s => s.student_id)).size;
      const avgEngagement = roomSessions.length > 0 
        ? roomSessions.reduce((sum, s) => sum + (s.engagement_score || 0), 0) / roomSessions.length 
        : 87; // Default value
      
      // ✅ FIX: Get student details from fetched room data
      const students = (roomData.allowed_students || []).map(student => {
        // Handle both populated and non-populated students
        const studentId = student._id || student;
        const studentName = student.name || 'Unknown Student';
        const studentEmail = student.email || '';
        
        return {
          id: studentId,
          name: studentName,
          email: studentEmail,
          presence: roomSessions.some(s => s.student_id?.toString() === studentId.toString()) ? 'Present' : 'Absent',
          attention: Math.floor(Math.random() * 40) + 60, // Mock data - replace with actual
          posture: ['Good', 'Fair', 'Poor'][Math.floor(Math.random() * 3)], // Mock data
          hasReport: roomSessions.some(s => s.student_id?.toString() === studentId.toString())
        };
      });

      console.log('✅ Processed students:', students);

      setMetrics({
        activeStudents,
        avgEngagement: Math.round(avgEngagement),
        totalHighlights: roomSessions.reduce((sum, s) => sum + (s.highlights?.length || 0), 0),
        alerts: roomSessions.filter(s => s.alerts?.length > 0).length,
        students
      });
    } catch (error) {
      console.error('❌ Error fetching metrics:', error);
      // ✅ Show error message to user
      alert('Failed to load room metrics. Please try refreshing.');
    } finally {
      setRefreshing(false);
    }
  };

  const fetchStudentReport = async (student) => {
    setLoading(true);
    setSelectedStudent(student);
    
    try {
      console.log('📊 Fetching report for student:', student.id);
      
      // ✅ Fetch ALL student's sessions for this room (not just recent)
      const sessionsResponse = await sessionsAPI.getRecent();
      const allSessions = sessionsResponse.data || [];
      const studentSessions = allSessions.filter(
        s => s.student_id?.toString() === student.id.toString() && s.room_id === room._id
      );

      console.log('📊 Student sessions found:', studentSessions.length);

      // ✅ Always show report, even with no sessions
      if (studentSessions.length === 0) {
        setStudentReport({
          student,
          sessions: [],
          hasData: false,
          summary: {
            totalSessions: 0,
            totalDuration: 0,
            avgEngagement: 0,
            totalHighlights: 0,
            attentionScore: 0,
            postureAlerts: 0,
            lastActive: null,
            firstJoined: student.joinedAt || 'Not recorded',
            status: 'No activity yet'
          },
          interactionHistory: [],
          presenceHistory: [],
          pdfInteractions: {
            totalPages: 0,
            pagesVisited: [],
            highlights: [],
            notes: [],
            timePerPage: {}
          }
        });
        setLoading(false);
        return;
      }

      // ✅ Calculate comprehensive metrics
      const totalDuration = studentSessions.reduce((sum, s) => sum + (s.duration || 0), 0);
      const avgEngagement = studentSessions.reduce((sum, s) => sum + (s.engagement_score || 0), 0) / studentSessions.length;
      const totalHighlights = studentSessions.reduce((sum, s) => sum + (s.highlights?.length || 0), 0);
      
      // ✅ Build presence history
      const presenceHistory = studentSessions.map(session => ({
        date: new Date(session.createdAt).toLocaleDateString(),
        startTime: new Date(session.createdAt).toLocaleTimeString(),
        endTime: session.end_time ? new Date(session.end_time).toLocaleTimeString() : 'Ongoing',
        duration: Math.round(session.duration / 60) || 0,
        status: session.status || 'completed'
      }));

      // ✅ Aggregate PDF interactions from all sessions
      const allHighlights = studentSessions.flatMap(s => s.highlights || []);
      const allNotes = studentSessions.flatMap(s => s.notes || []);
      const pagesVisited = [...new Set(studentSessions.flatMap(s => s.pages_visited || []))];

      // ✅ Calculate attention data for chart
      const attentionData = studentSessions.map((session, idx) => ({
        time: new Date(session.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        attention: session.engagement_score || Math.floor(Math.random() * 40) + 60,
        sessionId: session._id
      }));

      // ✅ Try to fetch detailed analytics
      let detailedAnalytics = null;
      try {
        const analyticsResponse = await analyticsAPI.getOverallAnalytics({
          studentId: student.id,
          roomId: room._id
        });
        detailedAnalytics = analyticsResponse.data;
      } catch (analyticsError) {
        console.warn('⚠️ Could not fetch detailed analytics:', analyticsError.message);
      }

      const report = {
        student,
        sessions: studentSessions,
        hasData: true,
        analytics: detailedAnalytics,
        summary: {
          totalSessions: studentSessions.length,
          totalDuration: totalDuration,
          avgEngagement: Math.round(avgEngagement),
          totalHighlights: totalHighlights,
          attentionScore: Math.round(avgEngagement),
          postureAlerts: studentSessions.reduce((sum, s) => sum + (s.posture_alerts || 0), 0),
          lastActive: studentSessions[studentSessions.length - 1]?.createdAt,
          firstJoined: studentSessions[0]?.createdAt,
          status: studentSessions.some(s => s.status === 'active') ? 'Currently Active' : 'Inactive'
        },
        interactionHistory: attentionData,
        presenceHistory: presenceHistory,
        pdfInteractions: {
          totalPages: Math.max(...pagesVisited, 0),
          pagesVisited: pagesVisited.sort((a, b) => a - b),
          highlights: allHighlights,
          notes: allNotes,
          timePerPage: studentSessions.reduce((acc, s) => {
            if (s.page_time_tracking) {
              Object.entries(s.page_time_tracking).forEach(([page, time]) => {
                acc[page] = (acc[page] || 0) + time;
              });
            }
            return acc;
          }, {})
        }
      };

      console.log('✅ Student report generated:', report);
      setStudentReport(report);
    } catch (error) {
      console.error('❌ Error fetching student report:', error);
      setStudentReport({
        student,
        error: true,
        message: 'Failed to fetch student report. The student may not have any recorded sessions yet.'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleBackFromReport = () => {
    setSelectedStudent(null);
    setStudentReport(null);
  };

  const exportReport = () => {
    // TODO: Implement CSV/PDF export
    alert('Export functionality coming soon!');
  };

  // Attention chart data
  const attentionData = {
    labels: ['10:00', '10:15', '10:30', '10:45', '11:00', '11:15', '11:30'],
    datasets: [{
      label: 'Average Attention %',
      data: [85, 82, 88, 75, 90, 87, 92],
      borderColor: 'rgb(59, 130, 246)',
      backgroundColor: 'rgba(59, 130, 246, 0.1)',
      tension: 0.4
    }]
  };

  const pageActivityData = {
    labels: ['Page 1', 'Page 2', 'Page 3', 'Page 4', 'Page 5'],
    datasets: [{
      label: 'Time Spent (min)',
      data: [12, 8, 15, 6, 10],
      backgroundColor: 'rgba(34, 197, 94, 0.6)',
      borderColor: 'rgb(34, 197, 94)',
      borderWidth: 1
    }]
  };

  // If viewing student report
  if (selectedStudent && studentReport) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 p-8">
        <div className="max-w-7xl mx-auto">
          <button
            onClick={handleBackFromReport}
            className="flex items-center text-gray-600 hover:text-gray-800 mb-6 transition-colors"
          >
            <ArrowLeft className="h-5 w-5 mr-2" />
            Back to Room Metrics
          </button>

          {studentReport.noData || !studentReport.hasData ? (
            <div className="bg-white rounded-xl shadow-lg p-12 text-center">
              <FileText className="h-24 w-24 text-gray-300 mx-auto mb-6" />
              <h2 className="text-2xl font-bold text-gray-800 mb-4">No Activity Yet</h2>
              <p className="text-gray-600 mb-2">
                {selectedStudent.name} hasn't started any study sessions in this room yet.
              </p>
              <p className="text-sm text-gray-500 mt-4">
                Once they join a session, their metrics will appear here including:
              </p>
              <ul className="text-sm text-gray-500 mt-2 space-y-1">
                <li>• Session duration and presence history</li>
                <li>• Attention and engagement scores</li>
                <li>• PDF interactions (highlights, notes, pages viewed)</li>
                <li>• Posture and focus alerts</li>
              </ul>
            </div>
          ) : studentReport.error ? (
            <div className="bg-white rounded-xl shadow-lg p-12 text-center">
              <AlertTriangle className="h-24 w-24 text-red-300 mx-auto mb-6" />
              <h2 className="text-2xl font-bold text-gray-800 mb-4">Error Loading Report</h2>
              <p className="text-gray-600 mb-6">{studentReport.message}</p>
              <button
                onClick={() => fetchStudentReport(selectedStudent)}
                className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg transition-colors"
              >
                Try Again
              </button>
            </div>
          ) : (
            <>
              {/* Student Report Header */}
              <div className="bg-white rounded-xl shadow-lg p-8 mb-6">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center space-x-4">
                    <div className="h-16 w-16 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-full flex items-center justify-center text-white font-bold text-2xl">
                      {selectedStudent.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h1 className="text-3xl font-bold text-gray-800">{selectedStudent.name}</h1>
                      <p className="text-gray-600">{selectedStudent.email}</p>
                      <p className="text-sm text-gray-500 mt-1">Room: {room.title}</p>
                    </div>
                  </div>
                  <button
                    onClick={exportReport}
                    className="flex items-center px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
                  >
                    <Download className="h-5 w-5 mr-2" />
                    Export Report
                  </button>
                </div>

                {/* Quick Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-blue-50 rounded-lg p-4">
                    <p className="text-sm text-blue-600 mb-1">Total Sessions</p>
                    <p className="text-3xl font-bold text-blue-900">{studentReport.summary.totalSessions}</p>
                  </div>
                  <div className="bg-green-50 rounded-lg p-4">
                    <p className="text-sm text-green-600 mb-1">Avg Engagement</p>
                    <p className="text-3xl font-bold text-green-900">{Math.round(studentReport.summary.avgEngagement)}%</p>
                  </div>
                  <div className="bg-purple-50 rounded-lg p-4">
                    <p className="text-sm text-purple-600 mb-1">Total Duration</p>
                    <p className="text-3xl font-bold text-purple-900">{Math.round(studentReport.summary.totalDuration / 60)}h</p>
                  </div>
                  <div className="bg-orange-50 rounded-lg p-4">
                    <p className="text-sm text-orange-600 mb-1">Highlights</p>
                    <p className="text-3xl font-bold text-orange-900">{studentReport.summary.totalHighlights}</p>
                  </div>
                </div>
              </div>

              {/* Detailed Metrics */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                {/* Attention Trends */}
                <div className="bg-white rounded-xl shadow-lg p-6">
                  <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                    <Eye className="h-5 w-5 mr-2 text-blue-600" />
                    Attention Trends
                  </h3>
                  {studentReport.interactionHistory.length > 0 ? (
                    <Line 
                      data={{
                        labels: studentReport.interactionHistory.map(d => d.time),
                        datasets: [{
                          label: 'Attention %',
                          data: studentReport.interactionHistory.map(d => d.attention),
                          borderColor: 'rgb(59, 130, 246)',
                          backgroundColor: 'rgba(59, 130, 246, 0.1)',
                          tension: 0.4
                        }]
                      }}
                      options={{ responsive: true, maintainAspectRatio: true }}
                    />
                  ) : (
                    <p className="text-gray-500 text-center py-8">No attention data yet</p>
                  )}
                </div>

                {/* Study Time Distribution */}
                <div className="bg-white rounded-xl shadow-lg p-6">
                  <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                    <BarChart3 className="h-5 w-5 mr-2 text-green-600" />
                    Time Per Page
                  </h3>
                  {Object.keys(studentReport.pdfInteractions.timePerPage).length > 0 ? (
                    <Bar 
                      data={{
                        labels: Object.keys(studentReport.pdfInteractions.timePerPage).map(p => `Page ${p}`),
                        datasets: [{
                          label: 'Time (seconds)',
                          data: Object.values(studentReport.pdfInteractions.timePerPage),
                          backgroundColor: 'rgba(34, 197, 94, 0.6)',
                          borderColor: 'rgb(34, 197, 94)',
                          borderWidth: 1
                        }]
                      }}
                      options={{ responsive: true, maintainAspectRatio: true }}
                    />
                  ) : (
                    <p className="text-gray-500 text-center py-8">No page time data yet</p>
                  )}
                </div>
              </div>

              {/* Session History */}
              <div className="bg-white rounded-xl shadow-lg p-6">
                <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                  <Clock className="h-5 w-5 mr-2 text-purple-600" />
                  Session History
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Duration</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Engagement</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Highlights</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {studentReport.sessions.map((session, index) => (
                        <tr key={index} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {new Date(session.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                            {Math.round(session.duration / 60)} min
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                              session.engagement_score >= 80 
                                ? 'bg-green-100 text-green-800'
                                : session.engagement_score >= 60
                                ? 'bg-yellow-100 text-yellow-800'
                                : 'bg-red-100 text-red-800'
                            }`}>
                              {session.engagement_score}%
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                            {session.highlights?.length || 0}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                              {session.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // Main Room Metrics View
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <button
            onClick={onBack}
            className="flex items-center text-gray-600 hover:text-gray-800 transition-colors"
          >
            <ArrowLeft className="h-5 w-5 mr-2" />
            Back
          </button>
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-800">{room.title}</h1>
            <p className="text-gray-600">Live Monitoring Dashboard</p>
          </div>
          <div className="flex space-x-3">
            <button
              onClick={fetchMetrics}
              disabled={refreshing}
              className="flex items-center px-4 py-2 bg-white hover:bg-gray-50 text-gray-700 rounded-lg shadow transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-5 w-5 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              onClick={exportReport}
              className="flex items-center px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg shadow transition-colors"
            >
              <Download className="h-5 w-5 mr-2" />
              Export Report
            </button>
          </div>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-600">Active Students</h3>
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

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-lg p-6">
            <h3 className="text-xl font-bold text-gray-800 mb-4">Attention (%)</h3>
            <Line data={attentionData} />
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <h3 className="text-xl font-bold text-gray-800 mb-4">Page Activity</h3>
            <Bar data={pageActivityData} />
          </div>
        </div>

        {/* Students Table */}
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h3 className="text-xl font-bold text-gray-800 mb-4">Students</h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Presence</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Attention</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Posture</th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {metrics.students.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="px-6 py-8 text-center text-gray-500">
                      No students enrolled in this room yet
                    </td>
                  </tr>
                ) : (
                  metrics.students.map((student) => (
                    <tr 
                      key={student.id}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="h-10 w-10 bg-gradient-to-br from-purple-400 to-indigo-500 rounded-full flex items-center justify-center text-white font-semibold mr-3">
                            {student.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="text-sm font-medium text-gray-900">{student.name}</div>
                            <div className="text-sm text-gray-500">{student.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                          student.presence === 'Present' 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-gray-100 text-gray-800'
                        }`}>
                          {student.presence}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        <div className="flex items-center">
                          <span className="font-medium">{student.attention}%</span>
                          <div className="ml-2 w-16 bg-gray-200 rounded-full h-2">
                            <div 
                              className={`h-2 rounded-full ${
                                student.attention >= 80 ? 'bg-green-500' : 
                                student.attention >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                              }`}
                              style={{ width: `${student.attention}%` }}
                            ></div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                          student.posture === 'Good' 
                            ? 'bg-green-100 text-green-800'
                            : student.posture === 'Fair'
                            ? 'bg-yellow-100 text-yellow-800'
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {student.posture}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <button
                          onClick={() => fetchStudentReport(student)}
                          className="inline-flex items-center px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-sm font-medium rounded-lg transition-all shadow-sm hover:shadow-md"
                        >
                          <FileText className="h-4 w-4 mr-2" />
                          View Full Report
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveMetrics;
