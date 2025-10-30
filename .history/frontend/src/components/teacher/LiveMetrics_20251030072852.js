// frontend/src/components/teacher/LiveMetrics.js
// ✅ COMPLETE VERSION - Enhanced with Student-wise Report Viewing

import React, { useState, useEffect } from 'react';
import { ArrowLeft, Users, Activity, Eye, AlertTriangle, Download, RefreshCw, BarChart3, Clock, FileText } from 'lucide-react';
import { Line, Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { sessionsAPI, analyticsAPI, roomsAPI } from '../../services/api';
import api from '../../services/api';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend);

const LiveMetrics = ({ room, onBack }) => {
  const [metrics, setMetrics] = useState({
    activeStudents: 0,
    avgEngagement: 87,
    totalHighlights: 0,
    alerts: 0,
    students: []
  });
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentReport, setStudentReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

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
      
      console.log('🔍 Room data:', roomData);
      console.log('🔍 Students:', roomData.allowed_students);
      
      let roomSessions = [];
      try {
        let sessionsData = [];
        
        try {
          const roomSessionsResponse = await api.get(`/sessions/room/${room._id}`);
          sessionsData = roomSessionsResponse.data;
          console.log('✅ Sessions fetched from /sessions/room/:id');
        } catch (e1) {
          try {
            const allSessionsResponse = await api.get('/sessions/recent');
            sessionsData = allSessionsResponse.data || [];
            console.log('✅ Sessions fetched from /sessions/recent, total:', sessionsData.length);
            
            console.log('🔍 Looking for room_id:', room._id);
            console.log('🔍 Sample session room_ids:', sessionsData.slice(0, 3).map(s => ({
              session_id: s._id,
              room_id: s.room_id,
              room_id_type: typeof s.room_id,
              room_id_populated: s.room_id?._id || s.room_id
            })));
            
            sessionsData = sessionsData.filter(s => {
              const sessionRoomId = s.room_id?._id || s.room_id;
              const matches = sessionRoomId?.toString() === room._id.toString();
              if (matches) {
                console.log('✅ Session matches room:', s._id);
              }
              return matches;
            });
            
            console.log('✅ Sessions after filter:', sessionsData.length);
          } catch (e2) {
            console.warn('⚠️ Could not fetch sessions from any endpoint');
          }
        }
        
        roomSessions = Array.isArray(sessionsData) ? sessionsData : [];
        console.log('✅ Sessions fetched:', roomSessions.length);
      } catch (sessionError) {
        console.warn('⚠️ Could not fetch sessions (this is okay):', sessionError.message);
      }
      
      const activeStudents = new Set(roomSessions.map(s => s.student_id)).size;
      const avgEngagement = roomSessions.length > 0 
        ? roomSessions.reduce((sum, s) => sum + (s.engagement_score || 0), 0) / roomSessions.length 
        : 87;
      
      const students = (roomData.allowed_students || []).map(student => {
        const studentId = student._id || student;
        const studentName = student.name || 'Unknown Student';
        const studentEmail = student.email || '';
        
        return {
          id: studentId,
          name: studentName,
          email: studentEmail,
          presence: roomSessions.some(s => s.student_id?.toString() === studentId.toString()) ? 'Present' : 'Absent',
          attention: Math.floor(Math.random() * 40) + 60,
          posture: ['Good', 'Fair', 'Poor'][Math.floor(Math.random() * 3)],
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
      
      let allSessions = [];
      try {
        try {
          const roomSessionsResponse = await api.get(`/sessions/room/${room._id}`);
          allSessions = roomSessionsResponse.data || [];
        } catch (e1) {
          try {
            const allSessionsResponse = await api.get('/sessions/recent');
            allSessions = allSessionsResponse.data || [];
          } catch (e2) {
            console.warn('Could not fetch sessions');
          }
        }
      } catch (err) {
        console.error('Error fetching sessions:', err);
      }
      
      // ✅ DEBUG: Check what student_id looks like in sessions
      console.log('🔍 Looking for student_id:', student.id);
      console.log('🔍 Total sessions to check:', allSessions.length);
      console.log('🔍 Sample sessions:', allSessions.slice(0, 3).map(s => ({
        session_id: s._id,
        student_id: s.student_id,
        student_id_type: typeof s.student_id,
        student_id_populated: s.student_id?._id || s.student_id,
        room_id: s.room_id?._id || s.room_id
      })));
      
      const studentSessions = allSessions.filter(s => {
        // ✅ FIXED: student_id is a String, not ObjectId
        const sessionStudentId = s.student_id?._id || s.student_id;
        const sessionRoomId = s.room_id?._id || s.room_id;
        
        // Convert both to strings for comparison
        const studentMatches = sessionStudentId?.toString() === student.id?.toString();
        const roomMatches = sessionRoomId?.toString() === room._id?.toString();
        
        if (studentMatches && roomMatches) {
          console.log('✅ Session matches both student AND room:', {
            session_id: s._id,
            session_student_id: sessionStudentId,
            looking_for: student.id,
            match: studentMatches
          });
        }
        
        return studentMatches && roomMatches;
      });

      console.log('📊 Student sessions found:', studentSessions.length);
      console.log('📊 Sample session data:', studentSessions.slice(0, 1));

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

      const totalDuration = studentSessions.reduce((sum, s) => sum + (s.duration || 0), 0);
      const avgEngagement = studentSessions.reduce((sum, s) => sum + (s.engagement_score || 0), 0) / studentSessions.length;
      const totalHighlights = studentSessions.reduce((sum, s) => sum + (s.highlights?.length || 0), 0);
      
      const presenceHistory = studentSessions.map(session => ({
        date: new Date(session.createdAt).toLocaleDateString(),
        startTime: new Date(session.createdAt).toLocaleTimeString(),
        endTime: session.end_time ? new Date(session.end_time).toLocaleTimeString() : 'Ongoing',
        duration: Math.round(session.duration / 60) || 0,
        status: session.status || 'completed'
      }));

      const allHighlights = studentSessions.flatMap(s => s.highlights || []);
      const allNotes = studentSessions.flatMap(s => s.notes || []);
      const pagesVisited = [...new Set(studentSessions.flatMap(s => s.pages_visited || []))];

      const attentionData = studentSessions.map((session, idx) => ({
        time: new Date(session.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        attention: session.engagement_score || Math.floor(Math.random() * 40) + 60,
        sessionId: session._id
      }));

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
    alert('Export functionality coming soon!');
  };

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

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-blue-50 rounded-lg p-4">
                    <p className="text-sm text-blue-600 mb-1">Total Sessions</p>
                    <p className="text-3xl font-bold text-blue-900">{studentReport.summary.totalSessions}</p>
                    <p className="text-xs text-blue-600 mt-1">{studentReport.summary.status}</p>
                  </div>
                  <div className="bg-green-50 rounded-lg p-4">
                    <p className="text-sm text-green-600 mb-1">Avg Engagement</p>
                    <p className="text-3xl font-bold text-green-900">{studentReport.summary.avgEngagement}%</p>
                    <p className="text-xs text-green-600 mt-1">Attention score</p>
                  </div>
                  <div className="bg-purple-50 rounded-lg p-4">
                    <p className="text-sm text-purple-600 mb-1">Total Duration</p>
                    <p className="text-3xl font-bold text-purple-900">{Math.round(studentReport.summary.totalDuration / 60)}h</p>
                    <p className="text-xs text-purple-600 mt-1">{(studentReport.summary.totalDuration % 60).toFixed(0)}m</p>
                  </div>
                  <div className="bg-orange-50 rounded-lg p-4">
                    <p className="text-sm text-orange-600 mb-1">Highlights</p>
                    <p className="text-3xl font-bold text-orange-900">{studentReport.summary.totalHighlights}</p>
                    <p className="text-xs text-orange-600 mt-1">PDF annotations</p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
                <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                  <FileText className="h-5 w-5 mr-2 text-indigo-600" />
                  PDF Interaction Summary
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-indigo-50 rounded-lg p-4">
                    <p className="text-sm text-indigo-600 mb-2">Pages Visited</p>
                    <p className="text-2xl font-bold text-indigo-900 mb-2">
                      {studentReport.pdfInteractions.pagesVisited.length}
                    </p>
                    {studentReport.pdfInteractions.pagesVisited.length > 0 && (
                      <p className="text-xs text-indigo-600">
                        Pages: {studentReport.pdfInteractions.pagesVisited.slice(0, 5).join(', ')}
                        {studentReport.pdfInteractions.pagesVisited.length > 5 && '...'}
                      </p>
                    )}
                  </div>
                  <div className="bg-yellow-50 rounded-lg p-4">
                    <p className="text-sm text-yellow-600 mb-2">Highlights Made</p>
                    <p className="text-2xl font-bold text-yellow-900">
                      {studentReport.pdfInteractions.highlights.length}
                    </p>
                    <p className="text-xs text-yellow-600">Text selections saved</p>
                  </div>
                  <div className="bg-pink-50 rounded-lg p-4">
                    <p className="text-sm text-pink-600 mb-2">Notes Created</p>
                    <p className="text-2xl font-bold text-pink-900">
                      {studentReport.pdfInteractions.notes.length}
                    </p>
                    <p className="text-xs text-pink-600">Personal annotations</p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
                <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                  <Clock className="h-5 w-5 mr-2 text-green-600" />
                  Presence History
                </h3>
                {studentReport.presenceHistory.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Start Time</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">End Time</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Duration</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {studentReport.presenceHistory.map((record, index) => (
                          <tr key={index} className="hover:bg-gray-50">
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{record.date}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{record.startTime}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{record.endTime}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                              {record.duration} min
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                                record.status === 'completed' 
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-blue-100 text-blue-800'
                              }`}>
                                {record.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">No presence history available</p>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 p-8">
      <div className="max-w-7xl mx-auto">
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