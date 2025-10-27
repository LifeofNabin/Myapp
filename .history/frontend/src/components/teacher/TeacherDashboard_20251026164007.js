import React, { useState, useEffect } from 'react';
import { roomAPI } from '../../services/api';
import socketService from '../../services/socket';
import RoomCreation from './RoomCreation';
import LiveMetrics from './LiveMetrics';
import { 
  Users, Plus, LogOut, BookOpen, Activity, 
  FileText, Settings, Bell, TrendingUp 
} from 'lucide-react';

const TeacherDashboard = ({ user, onLogout }) => {
  const [rooms, setRooms] = useState([]);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [activeSessions, setActiveSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalRooms: 0,
    totalStudents: 0,
    activeSessions: 0,
  });

  useEffect(() => {
    loadRooms();
    setupSocketListeners();

    return () => {
      socketService.off('student-joined');
      socketService.off('student-left');
      socketService.off('student-webcam-update');
    };
  }, []);

  const loadRooms = async () => {
    try {
      const response = await roomAPI.getAll();
      const roomsData = response.data.rooms;
      setRooms(roomsData);

      // Calculate stats
      const totalStudents = roomsData.reduce((sum, room) => 
        sum + room.allowed_students.length, 0
      );

      setStats({
        totalRooms: roomsData.length,
        totalStudents,
        activeSessions: 0,
      });

      // Join all rooms for socket updates
      roomsData.forEach(room => {
        socketService.joinRoom(room._id);
      });

      setLoading(false);
    } catch (error) {
      console.error('Error loading rooms:', error);
      setLoading(false);
    }
  };

  const setupSocketListeners = () => {
    socketService.connect();

    socketService.onStudentJoined((data) => {
      console.log('Student joined:', data);
      setStats(prev => ({ ...prev, activeSessions: prev.activeSessions + 1 }));
    });

    socketService.onStudentLeft((data) => {
      console.log('Student left:', data);
      setStats(prev => ({ 
        ...prev, 
        activeSessions: Math.max(0, prev.activeSessions - 1) 
      }));
    });
  };

  const handleRoomCreated = (newRoom) => {
    setRooms([newRoom, ...rooms]);
    setShowCreateModal(false);
    socketService.joinRoom(newRoom._id);
  };

  const handleSelectRoom = async (room) => {
    setSelectedRoom(room);
    
    // Load active sessions for this room
    try {
      const response = await roomAPI.getActiveSessions(room._id);
      setActiveSessions(response.data.sessions);
    } catch (error) {
      console.error('Error loading active sessions:', error);
    }
  };

  const handleSendMessage = async (roomId, message) => {
    try {
      await roomAPI.sendNotification(roomId, message);
      alert('Message sent to all students!');
    } catch (error) {
      alert('Failed to send message');
    }
  };

  const handleUploadPDF = async (roomId, file) => {
    try {
      await roomAPI.uploadPDF(roomId, file);
      alert('PDF uploaded successfully!');
      loadRooms();
    } catch (error) {
      alert('Failed to upload PDF');
    }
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
              <p className="text-sm text-gray-600">Teacher Dashboard</p>
            </div>
            <div className="flex items-center space-x-4">
              <button className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg">
                <Bell className="w-6 h-6" />
              </button>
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
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white p-6 rounded-lg shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Rooms</p>
                <p className="text-3xl font-bold text-gray-900">{stats.totalRooms}</p>
              </div>
              <BookOpen className="w-12 h-12 text-primary-600 opacity-20" />
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Students</p>
                <p className="text-3xl font-bold text-gray-900">{stats.totalStudents}</p>
              </div>
              <Users className="w-12 h-12 text-green-600 opacity-20" />
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Active Sessions</p>
                <p className="text-3xl font-bold text-gray-900">{stats.activeSessions}</p>
              </div>
              <Activity className="w-12 h-12 text-orange-600 opacity-20" />
            </div>
          </div>
        </div>

        {selectedRoom ? (
          /* Live Monitoring View */
          <div>
            <button
              onClick={() => setSelectedRoom(null)}
              className="mb-4 text-primary-600 hover:text-primary-700 font-medium"
            >
              ← Back to Rooms
            </button>
            <LiveMetrics 
              room={selectedRoom} 
              activeSessions={activeSessions}
              onSendMessage={handleSendMessage}
            />
          </div>
        ) : (
          /* Rooms List */
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-gray-900">My Rooms</h2>
              <button
                onClick={() => setShowCreateModal(true)}
                className="flex items-center space-x-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                <Plus className="w-5 h-5" />
                <span>Create Room</span>
              </button>
            </div>

            {rooms.length === 0 ? (
              <div className="bg-white p-12 rounded-lg shadow-sm text-center">
                <BookOpen className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No rooms yet</h3>
                <p className="text-gray-600 mb-6">Create your first room to get started</p>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                >
                  Create Your First Room
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {rooms.map((room) => (
                  <div
                    key={room._id}
                    className="bg-white p-6 rounded-lg shadow-sm hover:shadow-md transition-shadow cursor-pointer"
                    onClick={() => handleSelectRoom(room)}
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">{room.title}</h3>
                        <p className="text-sm text-gray-600">Code: {room.code}</p>
                      </div>
                      <FileText className="w-8 h-8 text-primary-600 opacity-50" />
                    </div>

                    <div className="space-y-2 mb-4">
                      <div className="flex items-center text-sm text-gray-600">
                        <Users className="w-4 h-4 mr-2" />
                        {room.allowed_students.length} students
                      </div>
                      {room.pdf_name && (
                        <div className="flex items-center text-sm text-gray-600">
                          <FileText className="w-4 h-4 mr-2" />
                          PDF uploaded
                        </div>
                      )}
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectRoom(room);
                      }}
                      className="w-full px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                    >
                      View Details
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create Room Modal */}
      {showCreateModal && (
        <RoomCreation
          onClose={() => setShowCreateModal(false)}
          onRoomCreated={handleRoomCreated}
          onUploadPDF={handleUploadPDF}
        />
      )}
    </div>
  );
};

export default TeacherDashboard;
  const [rooms, setRooms] = useState([]);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [activeSessions, setActiveSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalRooms: 0,
    totalStudents: 0,
    activeSessions: 0,
  });

  useEffect(() => {
    loadRooms();
    setupSocketListeners();

    return () => {
      socketService.off('student-joined');
      socketService.off('student-left');
      socketService.off('student-webcam-update');
    };
  }, []);

  const loadRooms = async () => {
    try {
      const response = await roomAPI.getAll();
      const roomsData = response.data.rooms;
      setRooms(roomsData);

      // Calculate stats
      const totalStudents = roomsData.reduce((sum, room) => 
        sum + room.allowed_students.length, 0
      );

      setStats({
        totalRooms: roomsData.length,
        totalStudents,
        activeSessions: 0,
      });

      // Join all rooms for socket updates
      roomsData.forEach(room => {
        socketService.joinRoom(room._id);
      });

      setLoading(false);
    } catch (error) {
      console.error('Error loading rooms:', error);
      setLoading(false);
    }
  };

  const setupSocketListeners = () => {
    socketService.connect();

    socketService.onStudentJoined((data) => {
      console.log('Student joined:', data);
      setStats(prev => ({ ...prev, activeSessions: prev.activeSessions + 1 }));
    });

    socketService.onStudentLeft((data) => {
      console.log('Student left:', data);
      setStats(prev => ({ 
        ...prev, 
        activeSessions: Math.max(0, prev.activeSessions - 1) 
      }));
    });
  };

  const handleRoomCreated = (newRoom) => {
    setRooms([newRoom, ...rooms]);
    setShowCreateModal(false);
    socketService.joinRoom(newRoom._id);
  };

  const handleSelectRoom = async (room) => {
    setSelectedRoom(room);
    
    // Load active sessions for this room
    try {
      const response = await roomAPI.getActiveSessions(room._id);
      setActiveSessions(response.data.sessions);
    } catch (error) {
      console.error('Error loading active sessions:', error);
    }
  };

  const handleSendMessage = async (roomId, message) => {
    try {
      await roomAPI.sendNotification(roomId, message);
      alert('Message sent to all students!');
    } catch (error) {
      alert('Failed to send message');
    }
  };

  const handleUploadPDF = async (roomId, file) => {
    try {
      await roomAPI.uploadPDF(roomId, file);
      alert('PDF uploaded successfully!');
      loadRooms();
    } catch (error) {
      alert('Failed to upload PDF');
    }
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
              <p className="text-sm text-gray-600">Teacher Dashboard</p>
            </div>
            <div className="flex items-center space-x-4">
              <button className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg">
                <Bell className="w-6 h-6" />
              </button>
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
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white p-6 rounded-lg shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Rooms</p>
                <p className="text-3xl font-bold text-gray-900">{stats.totalRooms}</p>
              </div>
              <BookOpen className="w-12 h-12 text-primary-600 opacity-20" />
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Students</p>
                <p className="text-3xl font-bold text-gray-900">{stats.totalStudents}</p>
              </div>
              <Users className="w-12 h-12 text-green-600 opacity-20" />
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Active Sessions</p>
                <p className="text-3xl font-bold text-gray-900">{stats.activeSessions}</p>
              </div>
              <Activity className="w-12 h-12 text-orange-600 opacity-20" />
            </div>
          </div>
        </div>

        {selectedRoom ? (
          /* Live Monitoring View */
          <div>
            <button
              onClick={() => setSelectedRoom(null)}
              className="mb-4 text-primary-600 hover:text-primary-700 font-medium"
            >
              ← Back to Rooms
            </button>
            <LiveMetrics 
              room={selectedRoom} 
              activeSessions={activeSessions}
              onSendMessage={handleSendMessage}
            />
          </div>
        ) : (
          /* Rooms List */
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-gray-900">My Rooms</h2>
              <button
                onClick={() => setShowCreateModal(true)}
                className="flex items-center space-x-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                <Plus className="w-5 h-5" />
                <span>Create Room</span>
              </button>
            </div>

            {rooms.length === 0 ? (
              <div className="bg-white p-12 rounded-lg shadow-sm text-center">
                <BookOpen className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No rooms yet</h3>
                <p className="text-gray-600 mb-6">Create your first room to get started</p>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                >
                  Create Your First Room
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {rooms.map((room) => (
                  <div
                    key={room._id}
                    className="bg-white p-6 rounded-lg shadow-sm hover:shadow-md transition-shadow cursor-pointer"
                    onClick={() => handleSelectRoom(room)}
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">{room.title}</h3>
                        <p className="text-sm text-gray-600">Code: {room.code}</p>
                      </div>
                      <FileText className="w-8 h-8 text-primary-600 opacity-50" />
                    </div>

                    <div className="space-y-2 mb-4">
                      <div className="flex items-center text-sm text-gray-600">
                        <Users className="w-4 h-4 mr-2" />
                        {room.allowed_students.length} students
                      </div>
                      {room.pdf_name && (
                        <div className="flex items-center text-sm text-gray-600">
                          <FileText className="w-4 h-4 mr-2" />
                          PDF uploaded
                        </div>
                      )}
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectRoom(room);
                      }}
                      className="w-full px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                    >
                      View Details
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create Room Modal */}
      {showCreateModal && (
        <RoomCreation
          onClose={() => setShowCreateModal(false)}
          onRoomCreated={handleRoomCreated}
          onUploadPDF={handleUploadPDF}
        />
      )}
    </div>
  );
};

export default TeacherDashboard;