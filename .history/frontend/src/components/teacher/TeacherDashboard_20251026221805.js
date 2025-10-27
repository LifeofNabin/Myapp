// frontend/src/components/teacher/TeacherDashboard.js
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI, roomsAPI } from '../../services/api'; // ✅ Use the configured API
import { Users, Plus, Edit, Trash2 } from 'lucide-react';
import RoomCreation from './RoomCreation';
import LiveMetrics from './LiveMetrics';

const TeacherDashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    maxParticipants: 10,
    schedule: {
      startTime: '',
      endTime: '',
      days: []
    }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUserData();
    fetchRooms();
  }, []);

  const fetchUserData = async () => {
    try {
      console.log('🔍 Fetching user data...');
      const response = await authAPI.getCurrentUser();
      console.log('✅ User data received:', response.data);
      setUser(response.data);
    } catch (error) {
      console.error('❌ Error fetching user:', error);
      console.error('Error details:', error.response?.status, error.response?.data);
      // Don't navigate on error - let the interceptor handle it
    }
  };

  const fetchRooms = async () => {
    try {
      console.log('🔍 Fetching rooms...');
      const response = await roomsAPI.getAll();
      console.log('✅ Rooms received:', response.data);
      setRooms(response.data);
    } catch (error) {
      console.error('❌ Error fetching rooms:', error);
      console.error('Error details:', error.response?.status, error.response?.data);
      // Set empty array on error so UI still renders
      setRooms([]);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleScheduleChange = (field, value) => {
    setFormData({
      ...formData,
      schedule: { ...formData.schedule, [field]: value }
    });
  };

  const handleDayToggle = (day) => {
    const days = formData.schedule.days.includes(day)
      ? formData.schedule.days.filter(d => d !== day)
      : [...formData.schedule.days, day];
    setFormData({
      ...formData,
      schedule: { ...formData.schedule, days }
    });
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      maxParticipants: 10,
      schedule: {
        startTime: '',
        endTime: '',
        days: []
      }
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        maxParticipants: parseInt(formData.maxParticipants)
      };

      if (editingRoom) {
        // ✅ Fixed - You'll need to add this method to roomsAPI
        await roomsAPI.update(editingRoom._id, payload);
      } else {
        await roomsAPI.create(payload); // ✅ Fixed
      }

      setShowCreateForm(false);
      setEditingRoom(null);
      resetForm();
      fetchRooms();
    } catch (error) {
      console.error('Error saving room:', error);
      alert('Failed to save room. Please try again.');
    }
  };

  const handleEdit = (room) => {
    setEditingRoom(room);
    setFormData({
      title: room.title,
      description: room.description,
      maxParticipants: room.maxParticipants,
      schedule: room.schedule
    });
    setShowCreateForm(true);
  };

  const handleDelete = async (roomId) => {
    if (!window.confirm('Are you sure you want to delete this room?')) return;

    try {
      // ✅ Fixed - You'll need to add this method to roomsAPI
      await roomsAPI.delete(roomId);
      fetchRooms();
    } catch (error) {
      console.error('Error deleting room:', error);
      alert('Failed to delete room. Please try again.');
    }
  };

  const handleMonitor = (room) => {
    setSelectedRoom(room);
  };

  const onBack = () => {
    setSelectedRoom(null);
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

  if (showCreateForm) {
    return (
      <RoomCreation
        initialData={formData}
        onSubmit={handleSubmit}
        onCancel={() => {
          setShowCreateForm(false);
          setEditingRoom(null);
          resetForm();
        }}
        editing={!!editingRoom}
        handleInputChange={handleInputChange}
        handleScheduleChange={handleScheduleChange}
        handleDayToggle={handleDayToggle}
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
            <Plus className="h-5 w-5 mr-2" />
            Create New Room
          </button>
        </div>

        {rooms.length === 0 ? (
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
              <Plus className="h-5 w-5 mr-2" />
              Create Classroom
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {rooms.map((room) => (
              <div
                key={room._id}
                className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow"
              >
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-xl font-bold text-gray-800 mb-1">{room.title}</h3>
                    <p className="text-gray-600">{room.description}</p>
                    <div className="flex items-center space-x-4 text-sm text-gray-600 mt-2">
                      <span>Participants: {room.participants?.length || 0}/{room.maxParticipants}</span>
                      <span>Schedule: {room.schedule.days.join(', ')}</span>
                    </div>
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleEdit(room)}
                      className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                    >
                      <Edit className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() => handleDelete(room._id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                    >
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