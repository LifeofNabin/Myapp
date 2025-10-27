import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  Users,
  Plus,
  BookOpen,
  TrendingUp,
  Clock,
  FileText,
  Settings,
  LogOut,
  Eye,
  Edit,
  Trash2,
  Upload,
  UserPlus,
  Activity
} from 'lucide-react';
import RoomCreation from './RoomCreation';
import LiveMetrics from './LiveMetrics';
import Analytics from '../shared/Analytics';
import Notifications from '../shared/Notifications';

const TeacherDashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [showLiveMetrics, setShowLiveMetrics] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalRooms: 0,
    totalStudents: 0,
    activeSessions: 0,
    avgEngagement: 0
  });
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [studentEmail, setStudentEmail] = useState('');
  const [roomForStudent, setRoomForStudent] = useState(null);

  useEffect(() => {
    fetchUserData();
    fetchRooms();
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
      const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/rooms`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setRooms(response.data);
    } catch (error) {
      console.error('Error fetching rooms:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/rooms/stats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const handleDeleteRoom = async (roomId) => {
    if (!window.confirm('Are you sure you want to delete this room?')) return;

    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${process.env.REACT_APP_API_URL}/api/rooms/${roomId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchRooms();
      fetchStats();
      alert('Room deleted successfully');
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to delete room');
    }
  };

  const handleUploadPDF = async (roomId, file) => {
    const formData = new FormData();
    formData.append('pdf', file);

    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${process.env.REACT_APP_API_URL}/api/rooms/${roomId}/upload-pdf`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data'
          }
        }
      );
      fetchRooms();
      alert('PDF uploaded successfully');
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to upload PDF');
    }
  };

  const handleAddStudent = async () => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${process.env.REACT_APP_API_URL}/api/rooms/${roomForStudent._id}/add-student`,
        { email: studentEmail },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setShowAddStudent(false);
      setStudentEmail('');
      setRoomForStudent(null);
      fetchRooms();
      alert('Student invitation sent successfully');
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to add student');
    }
  };

  const handleViewLiveMetrics = (room) => {
    setSelectedRoom(room);
    setShowLiveMetrics(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-purple-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (showCreateRoom) {
    return (
      <RoomCreation
        onBack={() => setShowCreateRoom(false)}
        onRoomCreated={() => {
          setShowCreateRoom(false);
          fetchRooms();
          fetchStats();
        }}
      />
    );
  }

  if (showLiveMetrics && selectedRoom) {
    return (
      <LiveMetrics
        room={selectedRoom}
        onBack={() => {
          setShowLiveMetrics(false);
          setSelectedRoom(null);
        }}
      />
    );
  }

  if (showAnalytics) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 p-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <button
              onClick={() => setShowAnalytics(false)}
              className="flex items-center text-gray-600 hover:text-gray-800"
            >
              ← Back to Dashboard
            </button>
            <h1 className="text-3xl font-bold text-gray-800">Analytics Overview</h1>
            <div className="w-32"></div>
          </div>
          <Analytics type="teacher" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100">
      {/* Header */}
      <header className="bg-white shadow-md">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <BookOpen className="h-8 w-8 text-purple-600" />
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
                <p className="text-xs text-gray-500">Teacher</p>
              </div>
              <div className="h-10 w-10 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-full flex items-center justify-center text-white font-semibold">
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
          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-purple-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Rooms</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{stats.totalRooms}</p>
              </div>
              <Users className="h-12 w-12 text-purple-500 opacity-80" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-blue-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Students</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{stats.totalStudents}</p>
              </div>
              <Users className="h-12 w-12 text-blue-500 opacity-80" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-green-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Active Sessions</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{stats.activeSessions}</p>
              </div>
              <Activity className="h-12 w-12 text-green-500 opacity-80" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-orange-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Avg Engagement</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{stats.avgEngagement}%</p>
              </div>
              <TrendingUp className="h-12 w-12 text-orange-500 opacity-80" />
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <button
            onClick={() => setShowCreateRoom(true)}
            className="bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white rounded-xl shadow-lg p-8 flex items-center justify-between transition-all transform hover:scale-105"
          >
            <div className="flex items-center space-x-4">
              <Plus className="h-10 w-10" />
              <div className="text-left">
                <span className="text-xl font-semibold block">Create New Room</span>
                <span className="text-sm opacity-90">Set up a new study room</span>
              </div>
            </div>
          </button>

          <button
            onClick={() => setShowAnalytics(true)}
            className="bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white rounded-xl shadow-lg p-8 flex items-center justify-between transition-all transform hover:scale-105"
          >
            <div className="flex items-center space-x-4">
              <TrendingUp className="h-10 w-10" />
              <div className="text-left">
                <span className="text-xl font-semibold block">View Analytics</span>
                <span className="text-sm opacity-90">Check performance metrics</span>
              </div>
            </div>
          </button>
        </div>

        {/* Rooms List */}
        <div className="bg-white rounded-xl shadow-md p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-800 flex items-center">
              <Users className="h-6 w-6 mr-2 text-purple-600" />
              My Rooms
            </h2>
          </div>

          {rooms.length === 0 ? (
            <div className="text-center py-12">
              <Users className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 mb-4">You haven't created any rooms yet</p>
              <button
                onClick={() => setShowCreateRoom(true)}
                className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-2 rounded-lg transition-colors"
              >
                Create Your First Room
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {rooms.map((room) => (
                <div
                  key={room._id}
                  className="bg-gradient-to-br from-purple-50 to-indigo-50 rounded-xl p-6 border border-purple-200 hover:shadow-lg transition-shadow"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-800 mb-1">{room.title}</h3>
                      <span className="bg-purple-600 text-white text-xs px-3 py-1 rounded-full">
                        {room.code}
                      </span>
                    </div>
                    <div className="flex space-x-1">
                      <button
                        onClick={() => handleDeleteRoom(room._id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center text-sm text-gray-600">
                      <Users className="h-4 w-4 mr-2" />
                      {room.students?.length || 0} Students
                    </div>
                    <div className="flex items-center text-sm text-gray-600">
                      <FileText className="h-4 w-4 mr-2" />
                      {room.pdfs?.length || 0} PDFs
                    </div>
                    <div className="flex items-center text-sm text-gray-600">
                      <Activity className="h-4 w-4 mr-2" />
                      {room.activeSessions || 0} Active
                    </div>
                  </div>

                  <div className="space-y-2">
                    <button
                      onClick={() => handleViewLiveMetrics(room)}
                      className="w-full bg-purple-600 hover:bg-purple-700 text-white py-2 rounded-lg flex items-center justify-center transition-colors"
                    >
                      <Eye className="h-4 w-4 mr-2" />
                      Live Metrics
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => {
                          setRoomForStudent(room);
                          setShowAddStudent(true);
                        }}
                        className="bg-blue-100 hover:bg-blue-200 text-blue-700 py-2 rounded-lg flex items-center justify-center text-sm transition-colors"
                      >
                        <UserPlus className="h-4 w-4 mr-1" />
                        Add Student
                      </button>

                      <label className="bg-green-100 hover:bg-green-200 text-green-700 py-2 rounded-lg flex items-center justify-center text-sm transition-colors cursor-pointer">
                        <Upload className="h-4 w-4 mr-1" />
                        Upload PDF
                        <input
                          type="file"
                          accept=".pdf"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files[0]) {
                              handleUploadPDF(room._id, e.target.files[0]);
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  {/* PDFs List */}
                  {room.pdfs && room.pdfs.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-purple-200">
                      <p className="text-xs text-gray-600 mb-2">PDFs:</p>
                      <div className="space-y-1">
                        {room.pdfs.map((pdf, idx) => (
                          <div key={idx} className="flex items-center text-xs text-gray-700">
                            <FileText className="h-3 w-3 mr-1 text-purple-600" />
                            <span className="truncate">{pdf.originalName}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Student Modal */}
      {showAddStudent && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl p-8 max-w-md w-full mx-4">
            <h3 className="text-2xl font-bold text-gray-800 mb-4">Add Student</h3>
            <p className="text-gray-600 mb-6">
              Add a student to <span className="font-semibold">{roomForStudent?.title}</span>
            </p>
            <input
              type="email"
              value={studentEmail}
              onChange={(e) => setStudentEmail(e.target.value)}
              placeholder="Student email address"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent mb-6"
            />
            <div className="flex space-x-4">
              <button
                onClick={() => {
                  setShowAddStudent(false);
                  setStudentEmail('');
                  setRoomForStudent(null);
                }}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleAddStudent}
                disabled={!studentEmail}
                className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                Send Invitation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeacherDashboard;