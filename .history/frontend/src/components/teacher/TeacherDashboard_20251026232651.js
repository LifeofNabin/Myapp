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
  const [rooms, setRooms] = useState([]);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  // REMOVED: formData, handleInputChange, handleScheduleChange, handleDayToggle, resetForm, handleSubmit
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
      setRooms([]);
    } finally {
      setLoading(false);
    }
  };

  // ⭐️ NEW: Function to handle a successfully created room from the modal ⭐️
  const handleRoomCreated = (newRoomData) => {
    console.log("Room created successfully. Adding to dashboard:", newRoomData);
    // 1. Update the rooms state with the new room data
    setRooms(prevRooms => [newRoomData, ...prevRooms]);
    // 2. Close the modal
    setShowCreateForm(false);
  };
  
  // ⭐️ NEW: Function to close the modal (and reset any editing state) ⭐️
  const handleCloseCreateForm = () => {
    setShowCreateForm(false);
    setEditingRoom(null);
  };

  // You will need to rewrite the edit and delete handlers to properly use 
  // the new room data structure if your API expects changes to `roomsAPI.update` and `roomsAPI.delete`.
  // The structure below is kept from your original code.

  const handleEdit = (room) => {
    // NOTE: If you need to edit, you must create a new component for editing 
    // that uses the new RoomCreation form fields, or adapt RoomCreation.js to handle initialData.
    // For now, only creation is fully supported.
    console.warn("Editing logic needs to be updated to match the new form structure.");
    // Example old logic:
    // setEditingRoom(room);
    // setFormData({
    //   title: room.title,
    //   description: room.description,
    //   maxParticipants: room.maxParticipants,
    //   schedule: room.schedule
    // });
    // setShowCreateForm(true);
  };

  const handleDelete = async (roomId) => {
    if (!window.confirm('Are you sure you want to delete this room?')) return;

    try {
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

  // ⭐️ CRITICAL FIX: Pass the correct props to the RoomCreation component ⭐️
  if (showCreateForm) {
    return (
      <RoomCreation
        // New props expected by RoomCreation.js
        onClose={handleCloseCreateForm}
        onRoomCreated={handleRoomCreated}
        
        // Remove old unused props: initialData, onSubmit, onCancel, editing, etc.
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
                    {/* NOTE: You might need to update these fields to match the properties returned by your room creation API response */}
                    <p className="text-gray-600">Subject: {room.subject}</p>
                    <div className="flex items-center space-x-4 text-sm text-gray-600 mt-2">
                      <span>Room Code: {room.code || 'N/A'}</span>
                      <span>Duration: {room.expected_duration} mins</span>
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