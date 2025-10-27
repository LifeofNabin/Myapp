// frontend/src/components/teacher/TeacherDashboard.js
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI, roomsAPI } from '../../services/api'; 
import { Users, Plus, Edit, Trash2 } from 'lucide-react';
import RoomCreation from './RoomCreation';
import LiveMetrics from './LiveMetrics';

const TeacherDashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [rooms, setRooms] = useState([]); // ✅ initialize as array
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUserData();
    fetchRooms();
  }, []);

  // Fetch current user
  const fetchUserData = async () => {
    try {
      const response = await authAPI.getCurrentUser();
      setUser(response.data);
    } catch (error) {
      console.error('Error fetching user:', error);
    }
  };

  // Fetch rooms
  const fetchRooms = async () => {
    try {
      const response = await roomsAPI.getAll();
      // ✅ If API returns { success, data } or array
      const roomsArray = Array.isArray(response.data) ? response.data : response.data.data || [];
      setRooms(roomsArray);
    } catch (error) {
      console.error('Error fetching rooms:', error);
      setRooms([]);
    } finally {
      setLoading(false);
    }
  };

  // Handle new room creation
  const handleRoomCreated = (newRoomData) => {
    setRooms(prev => [newRoomData, ...prev]);
    setShowCreateForm(false);
  };

  const handleCloseCreateForm = () => {
    setShowCreateForm(false);
  };

  const handleEdit = (room) => {
    // TODO: implement edit modal if needed
    console.warn('Edit functionality not implemented yet');
  };

  const handleDelete = async (roomId) => {
    if (!window.confirm('Are you sure you want to delete this room?')) return;
    try {
      await roomsAPI.delete(roomId);
      setRooms(prev => prev.filter(r => r._id !== roomId));
    } catch (error) {
      console.error('Error deleting room:', error);
      alert('Failed to delete room');
    }
  };

  const handleMonitor = (room) => setSelectedRoom(room);
  const onBack = () => setSelectedRoom(null);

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

  if (showCreateForm) {
    return (
      <RoomCreation
        onClose={handleCloseCreateForm}
        onRoomCreated={handleRoomCreated}
      />
    );
  }

  if (selectedRoom) {
    return <LiveMetrics room={selectedRoom} onBack={onBack} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-800">Classroom Dashboard</h1>
          <button
            onClick={() => setShowCreateForm(true)}
            className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg flex items-center transition-colors"
          >
            <Plus className="h-5 w-5 mr-2" /> Create New Room
          </button>
        </div>

        {(!rooms || rooms.length === 0) ? (
          <div className="bg-white rounded-xl shadow-md p-12 text-center">
            <Users className="h-24 w-24 text-gray-300 mx-auto mb-6" />
            <h2 className="text-2xl font-bold text-gray-800 mb-4">No Classrooms Yet</h2>
            <p className="text-gray-600 mb-6">
              Create your first classroom to start monitoring students
            </p>
            <button
              onClick={() => setShowCreateForm(true)}
              className="bg-purple-600 hover:bg-purple-700 text-white px-8 py-3 rounded-lg inline-flex items-center transition-colors"
            >
              <Plus className="h-5 w-5 mr-2" /> Create Classroom
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {rooms.map(room => (
              <div key={room._id} className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-xl font-bold text-gray-800 mb-1">{room.title}</h3>
                    <p className="text-gray-600">Subject: {room.subject}</p>
                    <div className="flex items-center space-x-4 text-sm text-gray-600 mt-2">
                      <span>Room Code: {room.code || 'N/A'}</span>
                      <span>Duration: {room.expected_duration} mins</span>
                    </div>
                  </div>
                  <div className="flex space-x-2">
                    <button onClick={() => handleEdit(room)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg">
                      <Edit className="h-5 w-5" />
                    </button>
                    <button onClick={() => handleDelete(room._id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg">
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                </div>
                <button
                  onClick={() => handleMonitor(room)}
                  className="w-full bg-purple-600 hover:bg-purple-700 text-white py-3 rounded-lg flex items-center justify-center transition-colors"
                >
                  Monitor Room
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default TeacherDashboard;
