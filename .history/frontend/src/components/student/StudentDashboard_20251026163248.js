import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  BookOpen, Plus, LogOut, Calendar, Clock, Target, 
  Users, Bell, TrendingUp, FileText 
} from 'lucide-react';
import { roomAPI, routineAPI } from '../../services/api';
import socketService from '../../services/socket';

const StudentDashboard = ({ user, onLogout }) => {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [joinCode, setJoinCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [showJoinModal, setShowJoinModal] = useState(false);

  useEffect(() => {
    loadData();
    setupSocketListeners();

    return () => {
      socketService.off('notification');
      socketService.off('pdf-uploaded');
    };
  }, []);

  const loadData = async () => {
    try {
      const [roomsRes, routinesRes] = await Promise.all([
        roomAPI.getAll(),
        routineAPI.getAll('active'),
      ]);

      setRooms(roomsRes.data.rooms);
      setRoutines(routinesRes.data.routines);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const setupSocketListeners = () => {
    socketService.connect();

    // Listen for notifications
    socketService.onNotification((data) => {
      setNotifications((prev) => [
        {
          id: Date.now(),
          message: data.message,
          timestamp: data.timestamp,
        },
        ...prev,
      ]);
    });

    // Listen for PDF uploads
    socketService.onPDFUploaded((data) => {
      setNotifications((prev) => [
        {
          id: Date.now(),
          message: `New PDF uploaded in room`,
          timestamp: new Date(),
        },
        ...prev,
      ]);
      loadData();
    });

    // Join all user's rooms
    rooms.forEach((room) => {
      socketService.joinRoom(room._id);
    });
  };

  const handleJoinRoom = async () => {
    if (!joinCode.trim()) return;

    try {
      await roomAPI.join(joinCode.toUpperCase());
      setJoinCode('');
      setShowJoinModal(false);
      loadData();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to join room');
    }
  };

  const handleStartSession = (type, id) => {
    navigate(`/student/session/${type}/${id}`);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Welcome, {user.name}</h1>
              <p className="text-sm text-gray-600">Student Dashboard</p>
            </div>
            <div className="flex items-center space-x-4">
              {/* Notifications */}
              <div className="relative">
                <button className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg relative">
                  <Bell className="w-6 h-6" />
                  {notifications.length > 0 && (
                    <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
                  )}
                </button>
              </div>

              {/* Logout */}
              <button
                onClick={onLogout}
                className="flex items-center space-x-2 px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <LogOut className="w-5 h-5" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white p-6 rounded-lg shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Active Rooms</p>
                <p className="text-3xl font-bold text-gray-900">{rooms.length}</p>
              </div>
              <Users className="w-12 h-12 text-primary-600 opacity-20" />
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Study Plans</p>
                <p className="text-3xl font-bold text-gray-900">{routines.length}</p>
              </div>
              <Target className="w-12 h-12 text-green-600 opacity-20" />
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Notifications</p>
                <p className="text-3xl font-bold text-gray-900">{notifications.length}</p>
              </div>
              <Bell className="w-12 h-12 text-orange-600 opacity-20" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Teacher Rooms */}
          <div>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-900">Teacher Rooms</h2>
              <button
                onClick={() => setShowJoinModal(true)}
                className="flex items-center space-x-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                <Plus className="w-5 h-5" />
                <span>Join Room</span>
              </button>
            </div>

            <div className="space-y-4">
              {rooms.length === 0 ? (
                <div className="bg-white p-8 rounded-lg shadow-sm text-center">
                  <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600">No rooms yet</p>
                  <p className="text-sm text-gray-500 mt-1">Join a room using a code</p>
                </div>
              ) : (
                rooms.map((room) => (
                  <div
                    key={room._id}
                    className="bg-white p-6 rounded-lg shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">{room.title}</h3>
                        <p className="text-sm text-gray-600">Code: {room.code}</p>
                        <p className="text-sm text-gray-500 mt-1">
                          Teacher: {room.teacher_id.name}
                        </p>
                      </div>
                      <FileText className="w-8 h-8 text-primary-600 opacity-50" />
                    </div>
                    
                    {room.pdf_name && (
                      <p className="text-sm text-gray-600 mb-4">
                        📄 {room.pdf_name}
                      </p>
                    )}

                    <button
                      onClick={() => handleStartSession('room', room._id)}
                      className="w-full px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                    >
                      Start Session
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Self-Study Routines */}
          <div>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-900">Study Plans</h2>
              <button
                onClick={() => navigate('/student/study-plan')}
                className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              >
                <Plus className="w-5 h-5" />
                <span>New Plan</span>
              </button>
            </div>

            <div className="space-y-4">
              {routines.length === 0 ? (
                <div className="bg-white p-8 rounded-lg shadow-sm text-center">
                  <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600">No study plans yet</p>
                  <p className="text-sm text-gray-500 mt-1">Create a routine to get started</p>
                </div>
              ) : (
                routines.map((routine) => (
                  <div
                    key={routine._id}
                    className="bg-white p-6 rounded-lg shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">{routine.title}</h3>
                        <p className="text-sm text-gray-600">
                          {new Date(routine.start_date).toLocaleDateString()} - {new Date(routine.end_date).toLocaleDateString()}
                        </p>
                      </div>
                      <Target className="w-8 h-8 text-green-600 opacity-50" />
                    </div>

                    {/* Progress Bar */}
                    <div className="mb-4">
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-600">Progress</span>
                        <span className="font-medium text-gray-900">{routine.progress}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-green-600 h-2 rounded-full transition-all"
                          style={{ width: `${routine.progress}%` }}
                        ></div>
                      </div>
                    </div>

                    {/* Subjects */}
                    <div className="space-y-2 mb-4">
                      {routine.subjects.slice(0, 2).map((subject, idx) => (
                        <div key={idx} className="flex justify-between text-sm">
                          <span className="text-gray-600">{subject.name}</span>
                          <span className="text-gray-900">
                            {subject.actual_hours.toFixed(1)}h / {subject.target_hours}h
                          </span>
                        </div>
                      ))}
                    </div>

                    <button
                      onClick={() => navigate('/student/study-plan')}
                      className="w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                    >
                      View Details
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Recent Notifications */}
        {notifications.length > 0 && (
          <div className="mt-8">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Recent Notifications</h2>
            <div className="bg-white rounded-lg shadow-sm divide-y">
              {notifications.slice(0, 5).map((notif) => (
                <div key={notif.id} className="p-4 flex items-start">
                  <Bell className="w-5 h-5 text-primary-600 mr-3 mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <p className="text-gray-900">{notif.message}</p>
                    <p className="text-sm text-gray-500 mt-1">
                      {new Date(notif.timestamp).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Join Room Modal */}
      {showJoinModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Join a Room</h3>
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Enter room code (e.g., MATH01)"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent mb-4"
            />
            <div className="flex space-x-3">
              <button
                onClick={() => setShowJoinModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleJoinRoom}
                className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
              >
                Join
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentDashboard;