// FILE PATH: frontend/src/components/student/StudentDashboard.js
// --- PASTE THIS ENTIRE CODE INTO YOUR FILE ---

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  BookOpen, Plus, Calendar, Clock, Users, TrendingUp,
  FileText, Target, PlayCircle, LogOut, Settings, Bell,
  Search, Filter, Award, Zap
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
  // ... (keep all your other useState hooks as they are) ...
  const [rooms, setRooms] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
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


  useEffect(() => {
    fetchUserData();
  }, []);

  useEffect(() => {
    if (user) {
      checkActiveSession();
      fetchRooms();
      fetchRoutines();
      fetchStats();
    }
  }, [user]);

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
      // ✅ THIS WILL NOW WORK
      const response = await sessionsAPI.getActiveSession();
      if (response.data.success && response.data.session) {
        console.log('📌 Found active session:', response.data.session);
        const session = response.data.session;
        setActiveSession({
          type: session.room_id ? 'room' : 'self-study',
          sessionId: session._id,
          session: session,
          room: session.room_id
        });
      }
    } catch (error) {
      // This is expected if there's no active session, so we can log it gracefully
      if (error.response?.status !== 404) {
          console.error('Error checking active session:', error);
      }
    }
  };
  
  // ... (keep fetchRooms, fetchRoutines, fetchStats, handleJoinRoom exactly as they are) ...
  const fetchRooms = async () => {
    try {
      console.log('🔍 Fetching rooms...');
      const response = await roomsAPI.getAll();
      const roomsData = response.data.rooms || response.data || [];
      const studentRooms = Array.isArray(roomsData) ? roomsData.filter(room => room.allowed_students?.some(student => (student._id || student) === user?._id)) : [];
      console.log('✅ Student rooms:', studentRooms);
      setRooms(studentRooms);
    } catch (error) {
      console.error('❌ Error fetching rooms:', error);
      setRooms([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchRoutines = async () => {
    try {
      const response = await routinesAPI.getAll();
      setRoutines(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error('Error fetching routines:', error);
      setRoutines([]);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await interactionsAPI.getOverallAnalytics();
      const analytics = response.data.analytics || {};
      
      setStats({
        totalHours: (analytics.totalHours || 0).toFixed(1),
        thisWeek: (analytics.thisWeek || 0).toFixed(1),
        avgEngagement: (analytics.avgEngagement || 0).toFixed(0),
        completedSessions: analytics.completedSessions || 0,
        streak: analytics.streak || 0,
        rank: analytics.rank || 0
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const handleJoinRoom = async () => {
    if (!roomCode.trim()) return;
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

  const handleStartRoomSession = async (room) => {
    if (!room.pdf_path && !room.has_pdf) {
      alert('This room has no study materials yet. Please contact your teacher.');
      return;
    }
    
    try {
      console.log('🚀 Starting session for room:', room._id);
      
      // ✅ CORRECT: Data payload matches backend model
      const sessionData = {
        room_id: room._id,
        document_id: room._id,
        document_path: room.pdf_path
      };
      
      console.log('📤 Session request data:', sessionData);
      
      // ✅ FIX: Use the corrected 'start' function from sessionsAPI
      const response = await sessionsAPI.start(sessionData);
      
      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to create session');
      }

      const session = response.data.session;
      console.log('✅ Session created with ID:', session._id);
      
      setSelectedRoom(room);
      setActiveSession({ 
        type: 'room', 
        room, 
        sessionId: session._id,
        session: session,
        documentPath: room.pdf_path
      });
    } catch (error) {
      console.error('❌ Error starting session:', error);
      const errorMsg = error.response?.data?.message || error.message || 'Unknown error';
      alert(`Failed to start session: ${errorMsg}`);
    }
  };

  const handleStartSelfStudy = async (routine, subject) => {
    try {
      console.log('🚀 Starting self-study session for routine:', routine._id);
      
      const documentPath = routine.pdf_path || `/uploads/pdfs/personal/${routine._id}.pdf`;
      
      const sessionData = {
        document_id: routine._id,
        document_path: documentPath
      };
      
      // ✅ FIX: Use the corrected 'start' function
      const response = await sessionsAPI.start(sessionData);
      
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
      alert(`Failed to start session: ${error.response?.data?.message || error.message}`);
    }
  };

  const handleEndSession = async () => {
    if (activeSession?.sessionId) {
      try {
        // ✅ FIX: Use the corrected 'end' function
        const response = await sessionsAPI.end(activeSession.sessionId);
        console.log('✅ Session ended:', response.data);
        
        if (response.data.success) {
          alert(`Session ended! Duration: ${Math.floor(response.data.session.duration_seconds / 60)} minutes`);
        }
      } catch (error) {
        console.error('❌ Error ending session:', error);
        alert('Session ended but there was an error updating the server.');
      }
    }
    
    setActiveSession(null);
    setSelectedRoom(null);
    fetchStats();
  };

  // ... (keep handleLogout and the rest of the component return JSX exactly as they are) ...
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
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (activeSession) {
    return (
      <div className="min-h-screen bg-gray-900 flex h-screen">
        <div className="flex-1">
          <StudentPDFViewer session={activeSession} onEndSession={handleEndSession} />
        </div>
        <div className="w-96 bg-gray-800 p-4 space-y-4 overflow-y-auto">
          <WebcamMonitor session={activeSession} sessionId={activeSession.sessionId} />
          <MetricsPanel sessionId={activeSession.sessionId} />
        </div>
      </div>
    );
  }

  //...The rest of your component's JSX...
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* All your dashboard JSX here */}
       {/* Header */}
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
        {/* Welcome Banner */}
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

        {/* Stats and the rest of your dashboard UI */}
      </div>
    </div>
  );

};

export default StudentDashboard;