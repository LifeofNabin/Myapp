// FILE PATH: frontend/src/components/student/StudentDashboard.js
// ✅ FIXED: Analytics parsing, session management, error handling
// ✅ ADDED: Delete routine functionality
// ✅ IMPROVED: Routine card UI with subject, duration, and PDF status

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  BookOpen, Plus, Calendar, Clock, Users, TrendingUp,
  FileText, Target, PlayCircle, LogOut, Settings, Bell,
  Search, Filter, Award, Zap, AlertCircle, Trash2, Book
} from 'lucide-react';
import StudyPlan from './StudyPlan';
import StudentPDFViewer from './StudentPDFViewer';
import WebcamMonitor from './WebcamMonitor';
import MetricsPanel from './MetricsPanel';
import Analytics from '../shared/Analytics';
import Notifications from '../shared/Notifications';
import { authAPI, roomsAPI, routinesAPI, interactionsAPI, sessionsAPI } from '../../services/api';

const StudentDashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [resumableSession, setResumableSession] = useState(null);
  const [showJoinRoom, setShowJoinRoom] = useState(false);
  const [showStudyPlan, setShowStudyPlan] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [roomCode, setRoomCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [joiningRoom, setJoiningRoom] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSubject, setFilterSubject] = useState('all');
  const [stats, setStats] = useState({
    totalHours: 0,
    thisWeek: 0,
    avgEngagement: 0,
    completedSessions: 0,
    streak: 0,
    rank: 0
  });

  const [currentMetrics, setCurrentMetrics] = useState({
    faceDetected: false,
    lookingAtScreen: false,
    postureScore: 0,
    neckAngle: 0,
    backAngle: 0,
    hasPhone: false,
    engagementScore: 0,
    attentionRate: 0,
    blinkRate: 0,
    distractionCount: 0
  });

  useEffect(() => {
    checkActiveSession();
    fetchUserData();
  }, []);

  useEffect(() => {
    if (user && !activeSession) {
      fetchRooms();
      fetchRoutines();
      fetchStats();
    }
  }, [user, activeSession]);

  const formatDuration = (minutes) => {
    if (!minutes || minutes <= 0) return 'Not set';
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    const hStr = h > 0 ? `${h} hour${h > 1 ? 's' : ''}` : '';
    const mStr = m > 0 ? `${m} minute${m > 1 ? 's' : ''}` : '';
    return [hStr, mStr].filter(Boolean).join(' ');
  };

  const fetchUserData = async () => {
    try {
      const response = await authAPI.getCurrentUser();
      setUser(response.data);
    } catch (error) {
      console.error('Error fetching user:', error);
      navigate('/login');
    }
  };

  const checkActiveSession = async () => {
    try {
      const response = await sessionsAPI.getActiveSession();
      if (response.data.success && response.data.session) {
        const session = response.data.session;
        console.log('📌 Found resumable session:', session);
        
        let sessionType = 'self-study';
        let roomDetails = null;
        let routineDetails = null;

        if (session.room_id) {
          try {
            const roomResponse = await roomsAPI.getById(session.room_id._id || session.room_id);
            roomDetails = roomResponse.data.room || roomResponse.data;
            sessionType = 'room';
          } catch (e) {
            console.error("Failed to fetch details for resumable session's room:", e);
            setResumableSession(null);
            setLoading(false);
            return;
          }
        } else if (session.document_id) {
          try {
            const routineResponse = await routinesAPI.getById(session.document_id);
            routineDetails = routineResponse.data.routine || routineResponse.data;
          } catch (e) {
            console.error("Failed to fetch details for resumable session's routine:", e);
            setResumableSession(null);
            setLoading(false);
            return;
          }
        }
        
        setResumableSession({
          type: sessionType,
          sessionId: session._id,
          session: session,
          room: roomDetails,
          routine: routineDetails,
          documentPath: roomDetails?.pdf_path || routineDetails?.pdf_path
        });
      }
    } catch (error) {
      if (error.response?.status !== 404) {
        console.error('Error checking active session:', error);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResumeSession = () => {
    if (resumableSession) {
      console.log('▶️ Resuming session:', resumableSession);
      setActiveSession(resumableSession);
    }
  };

  // ✅ FIXED: Better error handling for discarding sessions
  const handleDiscardSession = async () => {
    if (resumableSession?.sessionId) {
      try {
        console.log('🗑️ Attempting to end session:', resumableSession.sessionId);
        await sessionsAPI.endSession(resumableSession.sessionId);
        console.log('✅ Old session discarded successfully');
      } catch (error) {
        console.error('❌ Error ending old session:', error);
        console.log('📥 Error response:', error.response?.data);
        // Continue anyway - don't block the user
      }
    }
    setResumableSession(null);
  };

  const fetchRooms = async () => {
    try {
      console.log('🔍 Fetching rooms...');
      const response = await roomsAPI.getAll();
      const roomsData = response.data.rooms || response.data || [];
      const studentRooms = Array.isArray(roomsData) 
        ? roomsData.filter(room => {
            if (!room.allowed_students || room.allowed_students.length === 0) return false;
            return room.allowed_students.some(student => {
              if (typeof student === 'object' && student !== null) {
                const studentId = student._id?.toString() || student.toString();
                return studentId === user?._id?.toString() || student.email === user?.email;
              }
              return student.toString() === user?._id?.toString();
            });
          })
        : [];
      console.log('✅ Student rooms:', studentRooms);
      setRooms(studentRooms);
    } catch (error) {
      console.error('❌ Error fetching rooms:', error);
      setRooms([]);
    }
  };

  const fetchRoutines = async () => {
    try {
      console.log('🔍 Fetching routines...');
      const response = await routinesAPI.getAll();
      console.log('📥 Routines response:', response.data);
      const routinesData = response.data.routines || response.data || [];
      console.log('📊 Routines array:', routinesData);
      setRoutines(Array.isArray(routinesData) ? routinesData : []);
    } catch (error) {
      console.error('Error fetching routines:', error);
      setRoutines([]);
    }
  };

  const handleDeleteRoutine = async (routineId) => {
    if (window.confirm('Are you sure you want to delete this routine? This action cannot be undone.')) {
      try {
        await routinesAPI.delete(routineId);
        setRoutines(prevRoutines => prevRoutines.filter(r => r._id !== routineId));
      } catch (error) {
        console.error('Error deleting routine:', error);
        alert('Failed to delete routine. Please try again.');
      }
    }
  };

  // ✅ FIXED: Parse numbers correctly to avoid toFixed error
  const fetchStats = async () => {
    try {
      const response = await interactionsAPI.getOverallAnalytics();
      const analytics = response.data.analytics || {};
      
      console.log('📊 Raw analytics data:', analytics);
      
      // Parse all values as numbers to ensure toFixed works
      const totalHours = parseFloat(analytics.totalHours) || 0;
      const thisWeek = parseFloat(analytics.thisWeek) || 0;
      const avgEngagement = parseFloat(analytics.avgEngagement) || 0;
      
      setStats({
        totalHours: totalHours.toFixed(1),
        thisWeek: thisWeek.toFixed(1),
        avgEngagement: avgEngagement.toFixed(0),
        completedSessions: parseInt(analytics.completedSessions) || 0,
        streak: parseInt(analytics.streak) || 0,
        rank: parseInt(analytics.rank) || 0
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
      // Set default values on error
      setStats({
        totalHours: '0.0',
        thisWeek: '0.0',
        avgEngagement: '0',
        completedSessions: 0,
        streak: 0,
        rank: 0
      });
    }
  };

  const handleJoinRoom = async () => {
    if (!roomCode.trim()) {
      alert('Please enter a room code');
      return;
    }
    try {
      setJoiningRoom(true);
      await roomsAPI.joinRoom(roomCode);
      setShowJoinRoom(false);
      setRoomCode('');
      await fetchRooms();
      alert('Successfully joined room!');
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to join room.';
      alert(errorMessage);
    } finally {
      setJoiningRoom(false);
    }
  };

  // ✅ FIXED: Better error handling and logging
  const handleStartRoomSession = async (room) => {
    if (!room.pdf_path && !room.has_pdf) {
      alert('This room has no study materials yet. Please contact your teacher.');
      return;
    }
    
    // End previous session if exists
    if (resumableSession?.sessionId) {
      try {
        console.log('🗑️ Ending previous session:', resumableSession.sessionId);
        await sessionsAPI.endSession(resumableSession.sessionId);
        console.log('✅ Previous session ended');
        setResumableSession(null);
      } catch (error) {
        console.error('❌ Error ending previous session:', error);
        console.log('📥 Error details:', error.response?.data);
        // Continue anyway
      }
    }
    
    try {
      console.log('🚀 Starting session for room:', room._id);
      const sessionData = {
        room_id: room._id,
        document_id: room._id,
        document_path: room.pdf_path
      };
      console.log('📤 Session data:', sessionData);
      
      const response = await sessionsAPI.createSession(sessionData);
      console.log('📥 Session response:', response.data);
      
      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to create session');
      }
      
      const session = response.data.session;
      console.log('✅ Session created with ID:', session._id);
      
      setActiveSession({ 
        type: 'room', 
        room, 
        sessionId: session._id,
        session: session,
        documentPath: room.pdf_path
      });
    } catch (error) {
      console.error('❌ Error starting session:', error);
      console.log('📥 Full error response:', error.response?.data);
      
      const errorMsg = error.response?.data?.message || error.message || 'Unknown error';
      alert(`Failed to start session: ${errorMsg}`);
    }
  };

  // ✅ FIXED: Better error handling
  const handleStartSelfStudy = async (routine, subject) => {
    // End previous session if exists
    if (resumableSession?.sessionId) {
      try {
        console.log('🗑️ Ending previous session:', resumableSession.sessionId);
        await sessionsAPI.endSession(resumableSession.sessionId);
        console.log('✅ Previous session ended');
        setResumableSession(null);
      } catch (error) {
        console.error('❌ Error ending previous session:', error);
        console.log('📥 Error details:', error.response?.data);
        // Continue anyway
      }
    }
    
    try {
      console.log('🚀 Starting self-study session for routine:', routine._id);
      const documentPath = routine.pdf_path || `/uploads/pdfs/${routine._id}.pdf`;
      const sessionData = {
        document_id: routine._id,
        document_path: documentPath
      };
      console.log('📤 Session data:', sessionData);
      
      const response = await sessionsAPI.createSession(sessionData);
      console.log('📥 Session response:', response.data);
      
      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to create session');
      }
      
      const session = response.data.session;
      setActiveSession({ 
        type: 'self-study', 
        routine, 
        subject, 
        sessionId: session._id,
        session: session,
        documentPath: documentPath
      });
    } catch (error) {
      console.error('❌ Error starting self-study session:', error);
      console.log('📥 Full error response:', error.response?.data);
      
      alert(`Failed to start session: ${error.response?.data?.message || error.message}`);
    }
  };

  const handleEndSession = async () => {
    if (activeSession?.sessionId) {
      try {
        const response = await sessionsAPI.endSession(activeSession.sessionId);
        if (response.data.success) {
          alert(`Session ended! Duration: ${Math.floor(response.data.session.duration_seconds / 60)} minutes`);
        }
      } catch (error) {
        console.error('❌ Error ending session:', error);
        alert('Session ended but there was an error updating the server.');
      }
    }
    setActiveSession(null);
    setResumableSession(null);
    setSelectedRoom(null);
    setCurrentMetrics({
      faceDetected: false,
      lookingAtScreen: false,
      postureScore: 0,
      neckAngle: 0,
      backAngle: 0,
      hasPhone: false,
      engagementScore: 0,
      attentionRate: 0,
      blinkRate: 0,
      distractionCount: 0
    });
  };

  const handleMetricsUpdate = (newMetrics) => {
    setCurrentMetrics(prev => ({
      ...prev,
      ...newMetrics
    }));
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('role');
    navigate('/login');
  };

  const filteredRooms = rooms.filter(room => {
    const matchesSearch = room.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         room.subject?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter = filterSubject === 'all' || room.subject === filterSubject;
    return matchesSearch && matchesFilter;
  });

  const subjects = [...new Set(rooms.map(room => room.subject).filter(Boolean))];

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (activeSession) {
    return (
      <div className="min-h-screen bg-gray-900">
        <div className="flex h-screen">
          <div className="flex-1">
            <StudentPDFViewer
              session={activeSession}
              onEndSession={handleEndSession}
            />
          </div>
          <div className="w-96 bg-gray-800 p-4 space-y-4 overflow-y-auto">
            <WebcamMonitor 
              session={activeSession} 
              sessionId={activeSession.sessionId}
              onMetricsUpdate={handleMetricsUpdate}
            />
            <MetricsPanel 
              sessionId={activeSession.sessionId}
              metrics={currentMetrics}
            />
          </div>
        </div>
      </div>
    );
  }

  if (showStudyPlan) {
    return (
      <StudyPlan
        routines={routines || []}
        onBack={() => setShowStudyPlan(false)}
        onRoutineCreated={fetchRoutines}
        onStartSession={handleStartSelfStudy}
      />
    );
  }

  if (showAnalytics) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <button
              onClick={() => setShowAnalytics(false)}
              className="flex items-center text-gray-600 hover:text-gray-800 transition-colors"
            >
              ← Back to Dashboard
            </button>
            <h1 className="text-3xl font-bold text-gray-800">My Analytics</h1>
            <div className="w-32"></div>
          </div>
          <Analytics type="student" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <header className="bg-white shadow-md sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-gradient-to-br from-blue-600 to-purple-600 p-2 rounded-xl">
              <BookOpen className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-800">StudyPulse</h1>
              <p className="text-xs text-gray-500">Smart Learning Platform</p>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <Notifications />
            <button className="p-2 hover:bg-gray-100 rounded-full transition-colors">
              <Settings className="h-5 w-5 text-gray-600" />
            </button>
            <div className="flex items-center space-x-3">
              <div className="text-right">
                <p className="text-sm font-medium text-gray-800">{user?.name}</p>
                <p className="text-xs text-gray-500">Student</p>
              </div>
              <div className="h-10 w-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold text-lg">
                {user?.name?.charAt(0).toUpperCase()}
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 hover:bg-red-50 rounded-full text-red-600 transition-colors"
              title="Logout"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Resume Session Banner */}
        {resumableSession && (
          <div className="bg-gradient-to-r from-orange-500 to-red-500 rounded-xl shadow-lg p-6 mb-6 text-white">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <AlertCircle className="h-10 w-10" />
                <div>
                  <h3 className="text-xl font-bold">You have an unfinished session!</h3>
                  <p className="text-orange-100 text-sm">
                    {resumableSession.type === 'room' 
                      ? `Room: ${resumableSession.room?.title}` 
                      : `Routine: ${resumableSession.routine?.title}`}
                  </p>
                </div>
              </div>
              <div className="flex space-x-3">
                <button
                  onClick={handleResumeSession}
                  className="bg-white text-orange-600 px-6 py-3 rounded-lg font-semibold hover:bg-orange-50 transition-colors flex items-center space-x-2"
                >
                  <PlayCircle className="h-5 w-5" />
                  <span>Resume</span>
                </button>
                <button
                  onClick={handleDiscardSession}
                  className="bg-white bg-opacity-20 text-white px-6 py-3 rounded-lg font-semibold hover:bg-opacity-30 transition-colors"
                >
                  End & Start Fresh
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl shadow-xl p-8 mb-8 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-3xl font-bold mb-2">Welcome back, {user?.name?.split(' ')[0]}! 👋</h2>
              <p className="text-blue-100">Ready to continue your learning journey?</p>
            </div>
            {stats.streak > 0 && (
              <div className="bg-white bg-opacity-20 rounded-xl p-4 text-center">
                <Zap className="h-8 w-8 mx-auto mb-2 text-yellow-300" />
                <p className="text-2xl font-bold">{stats.streak}</p>
                <p className="text-sm text-blue-100">Day Streak!</p>
              </div>
            )}
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-blue-500 hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Total Hours</p>
                <p className="text-3xl font-bold text-gray-800">{stats.totalHours}</p>
                <p className="text-xs text-gray-500 mt-1">All time</p>
              </div>
              <Clock className="h-12 w-12 text-blue-500 opacity-80" />
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-green-500 hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">This Week</p>
                <p className="text-3xl font-bold text-gray-800">{stats.thisWeek}h</p>
                <p className="text-xs text-green-600 mt-1">Keep it up!</p>
              </div>
              <Calendar className="h-12 w-12 text-green-500 opacity-80" />
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-purple-500 hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Avg Engagement</p>
                <p className="text-3xl font-bold text-gray-800">{stats.avgEngagement}%</p>
                <p className="text-xs text-gray-500 mt-1">Last 7 days</p>
              </div>
              <TrendingUp className="h-12 w-12 text-purple-500 opacity-80" />
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-orange-500 hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Completed</p>
                <p className="text-3xl font-bold text-gray-800">{stats.completedSessions}</p>
                <p className="text-xs text-gray-500 mt-1">Sessions</p>
              </div>
              <Target className="h-12 w-12 text-orange-500 opacity-80" />
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <button
            onClick={() => setShowJoinRoom(true)}
            className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-xl shadow-lg p-6 flex items-center justify-between transition-all transform hover:scale-105"
          >
            <div className="flex items-center space-x-3">
              <div className="bg-white bg-opacity-20 p-3 rounded-lg">
                <Plus className="h-6 w-6" />
              </div>
              <span className="text-lg font-semibold">Join Room</span>
            </div>
          </button>
          <button
            onClick={() => setShowStudyPlan(true)}
            className="bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white rounded-xl shadow-lg p-6 flex items-center justify-between transition-all transform hover:scale-105"
          >
            <div className="flex items-center space-x-3">
              <div className="bg-white bg-opacity-20 p-3 rounded-lg">
                <Calendar className="h-6 w-6" />
              </div>
              <span className="text-lg font-semibold">Study Plan</span>
            </div>
          </button>
          <button
            onClick={() => setShowAnalytics(true)}
            className="bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white rounded-xl shadow-lg p-6 flex items-center justify-between transition-all transform hover:scale-105"
          >
            <div className="flex items-center space-x-3">
              <div className="bg-white bg-opacity-20 p-3 rounded-lg">
                <TrendingUp className="h-6 w-6" />
              </div>
              <span className="text-lg font-semibold">Analytics</span>
            </div>
          </button>
        </div>

        {/* My Classrooms */}
        <div className="bg-white rounded-xl shadow-md p-6 mb-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-800 flex items-center">
              <Users className="h-6 w-6 mr-2 text-blue-600" />
              My Classrooms
            </h2>
            {rooms.length > 0 && (
              <div className="flex items-center space-x-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search rooms..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                  />
                </div>
                {subjects.length > 0 && (
                  <select
                    value={filterSubject}
                    onChange={(e) => setFilterSubject(e.target.value)}
                    className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                  >
                    <option value="all">All Subjects</option>
                    {subjects.map(subject => (
                      <option key={subject} value={subject}>{subject}</option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </div>
          {filteredRooms.length === 0 ? (
            <div className="text-center py-12">
              <Users className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 mb-4">
                {rooms.length === 0 
                  ? "You haven't joined any rooms yet" 
                  : "No rooms match your search"}
              </p>
              {rooms.length === 0 && (
                <button
                  onClick={() => setShowJoinRoom(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg transition-colors"
                >
                  Join Your First Room
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredRooms.map((room) => (
                <div
                  key={room._id}
                  className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-6 border-2 border-blue-200 hover:shadow-lg transition-all hover:border-blue-300"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-800 mb-1">{room.title}</h3>
                      {room.subject && <p className="text-sm text-gray-600">Subject: {room.subject}</p>}
                      {room.teacher_id?.name && <p className="text-xs text-gray-500 mt-1">Teacher: {room.teacher_id.name}</p>}
                    </div>
                    <button
                      onClick={() => handleStartRoomSession(room)}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm flex items-center space-x-1"
                    >
                      <PlayCircle className="h-4 w-4" />
                      <span>Start</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* My Routines */}
        <div className="bg-white rounded-xl shadow-md p-6 mb-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-800 flex items-center">
              <Clock className="h-6 w-6 mr-2 text-green-600" />
              My Daily Routines
            </h2>
            <button
              onClick={() => setShowStudyPlan(true)}
              className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm"
            >
              Add Routine
            </button>
          </div>
          {routines.length === 0 ? (
            <div className="text-center py-12">
              <Clock className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 mb-4">No routines created yet</p>
              <button
                onClick={() => setShowStudyPlan(true)}
                className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg transition-colors"
              >
                Create Routine
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {routines.map((routine) => (
                <div
                  key={routine._id}
                  className="bg-white rounded-xl shadow-md p-5 border-l-4 border-green-500 hover:shadow-lg transition-all flex flex-col justify-between h-full"
                >
                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="text-xl font-bold text-gray-800 pr-2">{routine.title}</h3>
                      <button
                        onClick={() => handleDeleteRoutine(routine._id)}
                        className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-100 rounded-full transition-colors flex-shrink-0"
                        title="Delete Routine"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </div>
                    <p className="text-sm text-gray-600 mb-4">{routine.description}</p>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center text-gray-700">
                        <Book className="h-4 w-4 mr-2 text-green-600" />
                        <span>Subject: <span className="font-semibold">{routine.subject || 'Not specified'}</span></span>
                      </div>
                      <div className="flex items-center text-gray-700">
                        <Clock className="h-4 w-4 mr-2 text-green-600" />
                        <span>Duration: <span className="font-semibold">{formatDuration(routine.duration_minutes)}</span></span>
                      </div>
                      <div className="flex items-center text-gray-700">
                        <FileText className="h-4 w-4 mr-2 text-green-600" />
                        <span>
                          PDF Status: 
                          {routine.pdf_path ? (
                            <span className="font-semibold text-green-700"> Attached</span>
                          ) : (
                            <span className="font-semibold text-gray-500"> Not Attached</span>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-5">
                    <button
                      onClick={() => handleStartSelfStudy(routine, routine.subject)}
                      className={`w-full font-bold py-2 px-4 rounded-lg flex items-center justify-center transition-colors ${
                        !routine.pdf_path 
                          ? 'bg-gray-400 text-gray-700 cursor-not-allowed' 
                          : 'bg-green-600 hover:bg-green-700 text-white'
                      }`}
                      disabled={!routine.pdf_path}
                    >
                      <PlayCircle className="h-5 w-5 mr-2" />
                      <span>Start Session</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Join Room Modal */}
      {showJoinRoom && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-96 shadow-lg">
            <h2 className="text-xl font-bold text-gray-800 mb-4">Join Room</h2>
            <input
              type="text"
              placeholder="Enter room code"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              onKeyPress={(e) => e.key === 'Enter' && handleJoinRoom()}
              className="w-full border border-gray-300 rounded-lg px-4 py-2 mb-4 focus:ring-2 focus:ring-blue-500 focus:border-transparent uppercase"
              disabled={joiningRoom}
              autoFocus
            />
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => {
                  setShowJoinRoom(false);
                  setRoomCode('');
                }}
                className="px-4 py-2 rounded-lg border border-gray-300 hover:bg-gray-100 transition-colors"
                disabled={joiningRoom}
              >
                Cancel
              </button>
              <button
                onClick={handleJoinRoom}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                disabled={joiningRoom || !roomCode.trim()}
              >
                {joiningRoom ? 'Joining...' : 'Join'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentDashboard;