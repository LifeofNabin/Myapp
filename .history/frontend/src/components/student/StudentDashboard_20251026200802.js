import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { 
  BookOpen, 
  Plus, 
  Calendar, 
  Clock, 
  Users, 
  TrendingUp,
  FileText,
  Target,
  PlayCircle,
  LogOut,
  Settings,
  Bell
} from 'lucide-react';
import StudyPlan from './StudyPlan';
import StudentPDFViewer from './StudentPDFViewer';
import WebcamMonitor from './WebcamMonitor';
import Analytics from '../shared/Analytics';
import Notifications from '../shared/Notifications';
import { authAPI, roomsAPI, routinesAPI, interactionsAPI } from '../../services/api';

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
      const response = await authAPI.getCurrentUser();
      setUser(response.data);
    } catch (error) {
      console.error('Error fetching user:', error);
      navigate('/login');
    }
  };

  const fetchRooms = async () => {
    try {
      const response = await roomsAPI.getStudentRooms();
      setRooms(response.data);
    } catch (error) {
      console.error('Error fetching rooms:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRoutines = async () => {
    try {
      const response = await routinesAPI.getAll();
      setRoutines(response.data);
    } catch (error) {
      console.error('Error fetching routines:', error);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await interactionsAPI.getStats();
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const handleJoinRoom = async () => {
    try {
      await roomsAPI.joinRoom(roomCode);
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
    localStorage.removeItem('refreshToken');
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
            <StudentPDFViewer
              session={activeSession}
              onEndSession={handleEndSession}
            />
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
            <button
              onClick={() => setShowAnalytics(false)}
              className="flex items-center text-gray-600 hover:text-gray-800"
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
      {/* Header */}
      <header className="bg-white shadow-md">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <BookOpen className="h-8 w-8 text-blue-600" />
            <h1 className="text-2xl font-bold text-gray-800">StudyPulse</h1>
          </div>
          <div className="flex items-center space-x-4">
            <Notifications />
            <button className="p-2 hover:bg-gray-100 rounded-full">
              <Settings className="h-5 w-5 text-gray-600" />
            </button>
            <div className="flex items-center space-x-3">
              <div className="text-right">
                <p className="text-sm font-medium text-gray-800">{user?.name}</p>
                <p className="text-xs text-gray-500">Student</p>
              </div>
              <div className="h-10 w-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold">
                {user?.name?.charAt(0)}
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 hover:bg-red-50 rounded-full text-red-600"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-blue-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Hours</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{stats.totalHours}</p>
              </div>
              <Clock className="h-12 w-12 text-blue-500 opacity-80" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-green-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">This Week</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{stats.thisWeek}h</p>
              </div>
              <Calendar className="h-12 w-12 text-green-500 opacity-80" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-purple-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Avg Engagement</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{stats.avgEngagement}%</p>
              </div>
              <TrendingUp className="h-12 w-12 text-purple-500 opacity-80" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-orange-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Sessions</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{stats.completedSessions}</p>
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
              <Plus className="h-8 w-8" />
              <span className="text-lg font-semibold">Join Room</span>
            </div>
          </button>

          <button
            onClick={() => setShowStudyPlan(true)}
            className="bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white rounded-xl shadow-lg p-6 flex items-center justify-between transition-all transform hover:scale-105"
          >
            <div className="flex items-center space-x-3">
              <Calendar className="h-8 w-8" />
              <span className="text-lg font-semibold">Study Plan</span>
            </div>
          </button>

          <button
            onClick={() => setShowAnalytics(true)}
            className="bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white rounded-xl shadow-lg p-6 flex items-center justify-between transition-all transform hover:scale-105"
          >
            <div className="flex items-center space-x-3">
              <TrendingUp className="h-8 w-8" />
              <span className="text-lg font-semibold">Analytics</span>
            </div>
          </button>
        </div>

        {/* My Rooms */}
        <div className="bg-white rounded-xl shadow-md p-6 mb-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-800 flex items-center">
              <Users className="h-6 w-6 mr-2 text-blue-600" />
              My Rooms
            </h2>
          </div>

          {rooms.length === 0 ? (
            <div className="text-center py-12">
              <Users className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 mb-4">You haven't joined any rooms yet</p>
              <button
                onClick={() => setShowJoinRoom(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg transition-colors"
              >
                Join Your First Room
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {rooms.map((room) => (
                <div
                  key={room._id}
                  className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-6 border border-blue-200 hover:shadow-lg transition-shadow"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-800">{room.title}</h3>
                      <p className="text-sm text-gray-600">by {room.teacher?.name}</p>
                    </div>
                    <span className="bg-blue-600 text-white text-xs px-3 py-1 rounded-full">
                      {room.code}
                    </span>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center text-sm text-gray-600">
                      <FileText className="h-4 w-4 mr-2" />
                      {room.pdfs?.length || 0} PDFs
                    </div>
                    <div className="flex items-center text-sm text-gray-600">
                      <Users className="h-4 w-4 mr-2" />
                      {room.students?.length || 0} Students
                    </div>
                  </div>

                  <button
                    onClick={() => handleStartRoomSession(room)}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg flex items-center justify-center transition-colors"
                  >
                    <PlayCircle className="h-5 w-5 mr-2" />
                    Start Session
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* My Study Routines */}
        <div className="bg-white rounded-xl shadow-md p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-800 flex items-center">
              <Calendar className="h-6 w-6 mr-2 text-green-600" />
              My Study Routines
            </h2>
          </div>

          {routines.length === 0 ? (
            <div className="text-center py-12">
              <Calendar className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 mb-4">No study routines created yet</p>
              <button
                onClick={() => setShowStudyPlan(true)}
                className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg transition-colors"
              >
                Create Study Plan
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {routines.map((routine) => (
                <div
                  key={routine._id}
                  className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-6 border border-green-200 hover:shadow-lg transition-shadow"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-800">{routine.title}</h3>
                      <p className="text-sm text-gray-600">{routine.type}</p>
                    </div>
                    <span className="bg-green-600 text-white text-xs px-3 py-1 rounded-full">
                      Active
                    </span>
                  </div>

                  <div className="space-y-3 mb-4">
                    {routine.subjects?.map((subject, idx) => (
                      <div key={idx}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-gray-700">{subject.name}</span>
                          <span className="text-gray-600">{subject.hoursCompleted || 0}/{subject.targetHours}h</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-green-600 h-2 rounded-full transition-all"
                            style={{ width: `${Math.min(((subject.hoursCompleted || 0) / subject.targetHours) * 100, 100)}%` }}
                          ></div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => setShowStudyPlan(true)}
                    className="w-full bg-green-600 hover:bg-green-700 text-white py-2 rounded-lg transition-colors"
                  >
                    View & Start
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Join Room Modal */}
      {showJoinRoom && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl p-8 max-w-md w-full mx-4">
            <h3 className="text-2xl font-bold text-gray-800 mb-6">Join Room</h3>
            <input
              type="text"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="Enter room code"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-6"
            />
            <div className="flex space-x-4">
              <button
                onClick={() => setShowJoinRoom(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleJoinRoom}
                disabled={!roomCode}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                Join Room
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentDashboard;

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
            <StudentPDFViewer
              session={activeSession}
              onEndSession={handleEndSession}
            />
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
            <button
              onClick={() => setShowAnalytics(false)}
              className="flex items-center text-gray-600 hover:text-gray-800"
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
      {/* Header */}
      <header className="bg-white shadow-md">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <BookOpen className="h-8 w-8 text-blue-600" />
            <h1 className="text-2xl font-bold text-gray-800">StudyPulse</h1>
          </div>
          <div className="flex items-center space-x-4">
            <Notifications />
            <button className="p-2 hover:bg-gray-100 rounded-full">
              <Settings className="h-5 w-5 text-gray-600" />
            </button>
            <div className="flex items-center space-x-3">
              <div className="text-right">
                <p className="text-sm font-medium text-gray-800">{user?.name}</p>
                <p className="text-xs text-gray-500">Student</p>
              </div>
              <div className="h-10 w-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold">
                {user?.name?.charAt(0)}
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 hover:bg-red-50 rounded-full text-red-600"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-blue-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Hours</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{stats.totalHours}</p>
              </div>
              <Clock className="h-12 w-12 text-blue-500 opacity-80" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-green-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">This Week</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{stats.thisWeek}h</p>
              </div>
              <Calendar className="h-12 w-12 text-green-500 opacity-80" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-purple-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Avg Engagement</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{stats.avgEngagement}%</p>
              </div>
              <TrendingUp className="h-12 w-12 text-purple-500 opacity-80" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-orange-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Sessions</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{stats.completedSessions}</p>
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
              <Plus className="h-8 w-8" />
              <span className="text-lg font-semibold">Join Room</span>
            </div>
          </button>

          <button
            onClick={() => setShowStudyPlan(true)}
            className="bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white rounded-xl shadow-lg p-6 flex items-center justify-between transition-all transform hover:scale-105"
          >
            <div className="flex items-center space-x-3">
              <Calendar className="h-8 w-8" />
              <span className="text-lg font-semibold">Study Plan</span>
            </div>
          </button>

          <button
            onClick={() => setShowAnalytics(true)}
            className="bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white rounded-xl shadow-lg p-6 flex items-center justify-between transition-all transform hover:scale-105"
          >
            <div className="flex items-center space-x-3">
              <TrendingUp className="h-8 w-8" />
              <span className="text-lg font-semibold">Analytics</span>
            </div>
          </button>
        </div>

        {/* My Rooms */}
        <div className="bg-white rounded-xl shadow-md p-6 mb-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-800 flex items-center">
              <Users className="h-6 w-6 mr-2 text-blue-600" />
              My Rooms
            </h2>
          </div>

          {rooms.length === 0 ? (
            <div className="text-center py-12">
              <Users className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 mb-4">You haven't joined any rooms yet</p>
              <button
                onClick={() => setShowJoinRoom(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg transition-colors"
              >
                Join Your First Room
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {rooms.map((room) => (
                <div
                  key={room._id}
                  className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-6 border border-blue-200 hover:shadow-lg transition-shadow"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-800">{room.title}</h3>
                      <p className="text-sm text-gray-600">by {room.teacher?.name}</p>
                    </div>
                    <span className="bg-blue-600 text-white text-xs px-3 py-1 rounded-full">
                      {room.code}
                    </span>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center text-sm text-gray-600">
                      <FileText className="h-4 w-4 mr-2" />
                      {room.pdfs?.length || 0} PDFs
                    </div>
                    <div className="flex items-center text-sm text-gray-600">
                      <Users className="h-4 w-4 mr-2" />
                      {room.students?.length || 0} Students
                    </div>
                  </div>

                  <button
                    onClick={() => handleStartRoomSession(room)}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg flex items-center justify-center transition-colors"
                  >
                    <PlayCircle className="h-5 w-5 mr-2" />
                    Start Session
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* My Study Routines */}
        <div className="bg-white rounded-xl shadow-md p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-800 flex items-center">
              <Calendar className="h-6 w-6 mr-2 text-green-600" />
              My Study Routines
            </h2>
          </div>

          {routines.length === 0 ? (
            <div className="text-center py-12">
              <Calendar className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 mb-4">No study routines created yet</p>
              <button
                onClick={() => setShowStudyPlan(true)}
                className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg transition-colors"
              >
                Create Study Plan
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {routines.map((routine) => (
                <div
                  key={routine._id}
                  className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-6 border border-green-200 hover:shadow-lg transition-shadow"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-800">{routine.title}</h3>
                      <p className="text-sm text-gray-600">{routine.type}</p>
                    </div>
                    <span className="bg-green-600 text-white text-xs px-3 py-1 rounded-full">
                      Active
                    </span>
                  </div>

                  <div className="space-y-3 mb-4">
                    {routine.subjects?.map((subject, idx) => (
                      <div key={idx}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-gray-700">{subject.name}</span>
                          <span className="text-gray-600">{subject.hoursCompleted}/{subject.targetHours}h</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-green-600 h-2 rounded-full transition-all"
                            style={{ width: `${(subject.hoursCompleted / subject.targetHours) * 100}%` }}
                          ></div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => setShowStudyPlan(true)}
                    className="w-full bg-green-600 hover:bg-green-700 text-white py-2 rounded-lg transition-colors"
                  >
                    View & Start
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Join Room Modal */}
      {showJoinRoom && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl p-8 max-w-md w-full mx-4">
            <h3 className="text-2xl font-bold text-gray-800 mb-6">Join Room</h3>
            <input
              type="text"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="Enter room code"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-6"
            />
            <div className="flex space-x-4">
              <button
                onClick={() => setShowJoinRoom(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleJoinRoom}
                disabled={!roomCode}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                Join Room
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentDashboard;