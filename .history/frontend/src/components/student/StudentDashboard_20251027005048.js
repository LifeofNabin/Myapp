// /Users/nabin/Desktop/Myapp/frontend/src/components/student/StudentDashboard.js
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
  Bell,
  Search,
  Filter,
  Award,
  Zap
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
      const response = await roomsAPI.getAll();
      // Filter rooms where student is enrolled
      const studentRooms = Array.isArray(response.data) 
        ? response.data.filter(room => 
            room.allowed_students?.some(s => s._id === user?._id || s.email === user?.email)
          )
        : [];
      setRooms(studentRooms);
    } catch (error) {
      console.error('Error fetching rooms:', error);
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
      const response = await interactionsAPI.getAnalytics();
      setStats(response.data || {
        totalHours: 0,
        thisWeek: 0,
        avgEngagement: 0,
        completedSessions: 0,
        streak: 0,
        rank: 0
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const handleJoinRoom = async () => {
    if (!roomCode.trim()) {
      alert('Please enter a room code');
      return;
    }

    try {
      await roomsAPI.joinRoom(roomCode);
      setShowJoinRoom(false);
      setRoomCode('');
      fetchRooms();
      alert('Successfully joined room!');
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to join room. Please check the code.');
    }
  };

  const handleStartRoomSession = (room) => {
    if (!room.has_pdf) {
      alert('This room has no study materials yet. Please contact your teacher.');
      return;
    }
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
    fetchRooms();
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    navigate('/login');
  };

  const filteredRooms = rooms.filter(room => {
    const matchesSearch = room.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         room.subject.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter = filterSubject === 'all' || room.subject === filterSubject;
    return matchesSearch && matchesFilter;
  });

  const subjects = [...new Set(rooms.map(room => room.subject))];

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

        {/* My Rooms */}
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
                      <p className="text-sm text-gray-600">Subject: {room.subject}</p>
                      <p className="text-xs text-gray-500 mt-1">by {room.teacher?.name || 'Teacher'}</p>
                    </div>
                    <div className="flex flex-col items-end space-y-2">
                      <span className="bg-blue-600 text-white text-xs px-3 py-1 rounded-full font-semibold">
                        {room.code}
                      </span>
                      {room.is_active && (
                        <span className="bg-green-500 text-white text-xs px-2 py-1 rounded-full">
                          Active
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center justify-between text-sm text-gray-600">
                      <span className="flex items-center">
                        <FileText className="h-4 w-4 mr-1" />
                        Materials:
                      </span>
                      <span className="font-medium">{room.has_pdf ? 'Available' : 'None'}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm text-gray-600">
                      <span className="flex items-center">
                        <Users className="h-4 w-4 mr-1" />
                        Students:
                      </span>
                      <span className="font-medium">{room.allowed_students?.length || 0}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleStartRoomSession(room)}
                    disabled={!room.has_pdf || !room.is_active}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-lg flex items-center justify-center transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed disabled:hover:bg-gray-300"
                  >
                    <PlayCircle className="h-5 w-5 mr-2" />
                    {room.has_pdf ? 'Start Session' : 'No Materials Yet'}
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
                className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg transition-colors inline-flex items-center"
              >
                <Plus className="h-5 w-5 mr-2" />
                Create Study Plan
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {routines.slice(0, 3).map((routine) => (
                <div
                  key={routine._id}
                  className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-6 border-2 border-green-200 hover:shadow-lg transition-all"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-800">{routine.title}</h3>
                      <p className="text-sm text-gray-600 capitalize">{routine.type} routine</p>
                    </div>
                    <span className="bg-green-600 text-white text-xs px-3 py-1 rounded-full">
                      Active
                    </span>
                  </div>

                  <div className="space-y-3 mb-4">
                    {routine.subjects?.slice(0, 2).map((subject, idx) => (
                      <div key={idx}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-gray-700">{subject.name}</span>
                          <span className="text-gray-600">
                            {subject.hoursCompleted || 0}/{subject.targetHours}h
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-green-600 h-2 rounded-full transition-all"
                            style={{ width: `${Math.min(((subject.hoursCompleted || 0) / subject.targetHours) * 100, 100)}%` }}
                          ></div>
                        </div>
                      </div>
                    ))}
                    {routine.subjects?.length > 2 && (
                      <p className="text-xs text-gray-500">+{routine.subjects.length - 2} more subjects</p>
                    )}
                  </div>

                  <button
                    onClick={() => setShowStudyPlan(true)}
                    className="w-full bg-green-600 hover:bg-green-700 text-white py-2.5 rounded-lg transition-colors flex items-center justify-center"
                  >
                    View & Start
                  </button>
                </div>
              ))}
            </div>
          )}

          {routines.length > 3 && (
            <div className="mt-6 text-center">
              <button
                onClick={() => setShowStudyPlan(true)}
                className="text-green-600 hover:text-green-700 font-medium"
              >
                View all {routines.length} routines →
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Join Room Modal */}
      {showJoinRoom && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full mx-4">
            <h3 className="text-2xl font-bold text-gray-800 mb-2">Join Classroom</h3>
            <p className="text-gray-600 mb-6">Enter the room code provided by your teacher</p>
            
            <input
              type="text"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="Enter 6-digit room code"
              maxLength={6}
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-6 text-center text-xl font-semibold tracking-wider uppercase"
            />
            
            <div className="flex space-x-4">
              <button
                onClick={() => {
                  setShowJoinRoom(false);
                  setRoomCode('');
                }}
                className="flex-1 px-4 py-3 border-2 border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleJoinRoom}
                disabled={roomCode.length !== 6}
                className="flex-1 px-4 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed font-semibold"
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