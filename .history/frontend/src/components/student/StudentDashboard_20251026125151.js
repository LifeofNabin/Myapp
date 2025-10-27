// frontend/src/components/student/StudentDashboard.js

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { BookOpen, Users, Plus, LogOut, Clock, TrendingUp } from 'lucide-react';
import Notifications from '../shared/Notifications';

const StudentDashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [routines, setRoutines] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [joinCode, setJoinCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const userData = JSON.parse(localStorage.getItem('user'));
    if (!userData || userData.role !== 'student') {
      navigate('/login');
      return;
    }
    setUser(userData);
    fetchDashboardData();
  }, [navigate]);

  const fetchDashboardData = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const headers = { Authorization: `Bearer ${token}` };

      const [routinesRes, roomsRes] = await Promise.all([
        axios.get(`${process.env.REACT_APP_API_URL}/api/selfstudy/routines`, { headers }),
        axios.get(`${process.env.REACT_APP_API_URL}/api/rooms`, { headers })
      ]);

      setRoutines(routinesRes.data.routines || []);
      setRooms(roomsRes.data.rooms || []);
      setLoading(false);
    } catch (err) {
      console.error('Failed to fetch dashboard data:', err);
      setLoading(false);
    }
  };

  const handleJoinRoom = async (e) => {
    e.preventDefault();
    setError('');

    try {
      const token = localStorage.getItem('accessToken');
      await axios.post(
        `${process.env.REACT_APP_API_URL}/api/rooms/join`,
        { code: joinCode.toUpperCase() },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setJoinCode('');
      fetchDashboardData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to join room');
    }
  };

  const handleStartSession = (type, id) => {
    if (type === 'room') {
      navigate(`/student/session/room/${id}`);
    } else {
      navigate(`/student/session/routine/${id}`);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">StudyPulse</h1>
              <p className="text-sm text-gray-600">Welcome, {user?.name}</p>
            </div>
            <div className="flex items-center gap-4">
              <Notifications notifications={notifications} />
              <button onClick={handleLogout} className="flex items-center gap-2 px-4 py-2 hover:bg-gray-100 rounded-lg">
                <LogOut className="w-5 h-5" />
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">{error}</div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-blue-600" />
                  My Study Plans
                </h2>
                <button
                  onClick={() => navigate('/student/create-routine')}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  <Plus className="w-4 h-4" />
                  Create
                </button>
              </div>

              {routines.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <p>No study plans yet. Create one to get started!</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {routines.map((routine) => (
                    <div key={routine._id} className="border rounded-lg p-4 hover:bg-gray-50 transition">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <h3 className="font-medium text-gray-900">{routine.title}</h3>
                          <p className="text-sm text-gray-600">
                            {new Date(routine.start_date).toLocaleDateString()} - {new Date(routine.end_date).toLocaleDateString()}
                          </p>
                          <div className="mt-2">
                            <div className="flex items-center gap-2 text-sm">
                              <span className="text-gray-600">Progress:</span>
                              <div className="flex-1 bg-gray-200 rounded-full h-2 max-w-xs">
                                <div
                                  className="bg-blue-600 h-2 rounded-full"
                                  style={{ width: `${routine.overall_progress}%` }}
                                ></div>
                              </div>
                              <span className="font-medium">{routine.overall_progress}%</span>
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => handleStartSession('routine', routine._id)}
                          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                        >
                          Start
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
                <Users className="w-5 h-5 text-purple-600" />
                Teacher Rooms
              </h2>

              {rooms.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <p>No rooms joined yet. Use a room code to join!</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {rooms.map((room) => (
                    <div key={room._id} className="border rounded-lg p-4 hover:bg-gray-50 transition">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-medium text-gray-900">{room.title}</h3>
                          <p className="text-sm text-gray-600">Code: {room.code}</p>
                          <p className="text-xs text-gray-500">Teacher: {room.teacher_id?.name}</p>
                        </div>
                        <button
                          onClick={() => handleStartSession('room', room._id)}
                          className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
                        >
                          Join
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="font-semibold mb-4">Join Room</h3>
              <form onSubmit={handleJoinRoom} className="space-y-3">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="Enter room code"
                  className="w-full px-4 py-2 border rounded-lg"
                  maxLength={10}
                />
                <button
                  type="submit"
                  className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Join Room
                </button>
              </form>
            </div>

            <div className="bg-gradient-to-br from-blue-50 to-indigo-100 rounded-lg p-6">
              <h3 className="font-semibold mb-2 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-blue-600" />
                Quick Stats
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Active Plans:</span>
                  <span className="font-semibold">{routines.filter(r => r.status === 'active').length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Rooms Joined:</span>
                  <span className="font-semibold">{rooms.length}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentDashboard;