import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { 
  BookOpen, Plus, Calendar, Clock, Users, TrendingUp,
  FileText, Target, PlayCircle, LogOut, Settings
} from 'lucide-react';
import StudyPlan from './StudyPlan';
import StudentPDFViewer from './StudentPDFViewer';
import WebcamMonitor from './WebcamMonitor';
import Analytics from '../shared/Analytics';
import Notifications from '../shared/Notifications';

const StudentDashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [showJoinRoom, setShowJoinRoom] = useState(false);
  const [showStudyPlan, setShowStudyPlan] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [roomCode, setRoomCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalHours: 0,
    thisWeek: 0,
    avgEngagement: 0,
    completedSessions: 0
  });

  useEffect(() => {
    fetchUserData();
    fetchRooms();
    fetchRoutines();
    fetchStats();
  }, []);

  const fetchUserData = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUser(response.data);
    } catch (error) {
      console.error('Error fetching user:', error);
      navigate('/login');
    }
  };

  const fetchRooms = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/rooms/student`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setRooms(response.data);
    } catch (error) {
      console.error('Error fetching rooms:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRoutines = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/routines`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setRoutines(response.data);
    } catch (error) {
      console.error('Error fetching routines:', error);
    }
  };

  const fetchStats = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/interactions/stats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const handleJoinRoom = async () => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${process.env.REACT_APP_API_URL}/api/rooms/join`,
        { code: roomCode },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setShowJoinRoom(false);
      setRoomCode('');
      fetchRooms();
      alert('Successfully joined room!');
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to join room');
    }
  };

  const handleStartRoomSession = (room) => {
    setSelectedRoom(room);
    setActiveSession({ type: 'room', room });
  };

  const handleStartSelfStudy = (routine, subject) => {
    setActiveSession({ type: 'self-study', routine, subject });
  };

  const handleEndSession = () => {
    setActiveSession(null);
    setSelectedRoom(null);
    fetchStats();
    fetchRoutines();
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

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
            <StudentPDFViewer session={activeSession} onEndSession={handleEndSession} />
          </div>
          <div className="w-96">
            <WebcamMonitor session={activeSession} />
          </div>
        </div>
      </div>
    );
  }

  if (showStudyPlan) {
    return (
      <StudyPlan
        routines={routines}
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
            <button onClick={() => setShowAnalytics(false)} className="flex items-center text-gray-600 hover:text-gray-800">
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
      {/* Header + Dashboard UI */}
      {/* ... (keep the existing JSX for stats, quick actions, rooms, routines, join room modal) */}
    </div>
  );
};

export default StudentDashboard;
