// frontend/src/components/teacher/TeacherDashboard.js
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI, roomsAPI } from '../../services/api'; 
import { Users, Plus, UserPlus, Upload, Edit, Trash2, Monitor, LogOut, BookOpen, Clock } from 'lucide-react'; // Added LogOut, BookOpen, Clock
import RoomCreation from './RoomCreation';
import LiveMetrics from './LiveMetrics';
import AddStudentModal from './AddStudentModal';
import UploadPDFModal from './UploadPDFModal';
import DeleteConfirmModal from './DeleteConfirmModal';

const TeacherDashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [loading, setLoading] = useState(true);

  // Modal states
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [showUploadPDFModal, setShowUploadPDFModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [activeRoom, setActiveRoom] = useState(null); // Room for modal actions

  useEffect(() => {
    fetchUserData();
    fetchRooms();
  }, []);

  const fetchUserData = async () => {
    try {
      const response = await authAPI.getCurrentUser();
      setUser(response.data);
    } catch (error) {
      console.error('Error fetching user:', error);
    }
  };

  const fetchRooms = async () => {
    try {
      const response = await roomsAPI.getAll();
      // Handle the response structure being an array or an object with a 'rooms' key
      const roomsArray = Array.isArray(response.data) ? response.data : response.data.rooms || [];
      setRooms(roomsArray);
    } catch (error) {
      console.error('Error fetching rooms:', error);
      setRooms([]);
    } finally {
      setLoading(false);
    }
  };

  // ⭐️ LOGOUT FUNCTIONALITY ⭐️
  const handleLogout = async () => {
    try {
      // 1. Attempt to call backend logout endpoint (optional, usually clears server session/refresh token)
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        // Assuming authAPI.logout expects the refreshToken in the body
        await authAPI.logout(refreshToken);
      }
    } catch (error) {
      console.warn('Backend logout failed or error:', error);
      // Continue to client-side clear even if backend fails
    } finally {
      // 2. Clear client-side tokens and data
      localStorage.removeItem('token'); 
      localStorage.removeItem('refreshToken');
      // 3. Redirect to the login page
      navigate('/login'); 
    }
  };

  // ROOM CREATION / UPDATE handlers (Kept from previous steps)
  const handleRoomCreated = (newRoom) => {
    setRooms(prev => [newRoom, ...prev]);
    setShowCreateForm(false);
  };

  const handleRoomUpdated = (updatedRoom) => {
    setRooms(prev => prev.map(room => 
      room._id === updatedRoom._id ? { ...room, ...updatedRoom } : room
    ));
    setShowEditModal(false);
    setActiveRoom(null);
  };

  const handleStudentAdded = (roomId, studentEmail) => {
    // Refresh rooms or update state
    fetchRooms();
  };

  const handlePDFUploaded = (roomId, filename) => {
    // Refresh rooms or update state
    fetchRooms();
  };

  const handleRoomDeleted = (roomId) => {
    setRooms(prev => prev.filter(r => r._id !== roomId));
    setShowDeleteModal(false);
    setActiveRoom(null);
  };

  const handleCloseCreateForm = () => setShowCreateForm(false);
  const handleMonitor = (room) => setSelectedRoom(room);

  // Modal action handlers
  const handleAddStudent = (room) => {
    setActiveRoom(room);
    setShowAddStudentModal(true);
  };

  const handleUploadPdf = (room) => {
    setActiveRoom(room);
    setShowUploadPDFModal(true);
  };

  const handleEdit = (room) => {
    setActiveRoom(room);
    setShowEditModal(true);
  };

  const handleDelete = (room) => {
    setActiveRoom(room);
    setShowDeleteModal(true);
  };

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

  // MODAL RENDERING (kept from your previous code)
  if (showCreateForm) {
    return <RoomCreation onClose={handleCloseCreateForm} onRoomCreated={handleRoomCreated} />;
  }

  if (showEditModal && activeRoom) {
    return (
      <RoomCreation 
        editRoom={activeRoom} 
        onClose={() => {
          setShowEditModal(false);
          setActiveRoom(null);
        }} 
        onRoomCreated={handleRoomUpdated} 
      />
    );
  }

  if (selectedRoom) {
    return <LiveMetrics room={selectedRoom} onBack={onBack} />;
  }

  // MAIN DASHBOARD RENDER
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">Classroom Dashboard</h1>
            <p className="text-gray-600 mt-1">Manage your study rooms and students</p>
          </div>
          <div className="flex space-x-4">
            {/* Create Room Button */}
            <button
              onClick={() => setShowCreateForm(true)}
              className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:shadow-lg text-white px-6 py-3 rounded-xl flex items-center transition-all font-semibold"
            >
              <Plus className="h-5 w-5 mr-2" /> Create New Room
            </button>

            {/* ⭐️ LOGOUT BUTTON ⭐️ */}
            <button
              onClick={handleLogout}
              className="bg-red-500 hover:bg-red-600 text-white px-6 py-3 rounded-xl flex items-center transition-all font-semibold"
            >
              <LogOut className="h-5 w-5 mr-2" /> Logout
            </button>
          </div>
        </div>

        {/* Empty State / Rooms Grid */}
        {(!rooms || rooms.length === 0) ? (
          <div className="bg-white rounded-xl shadow-md p-12 text-center">
            <Users className="h-24 w-24 text-gray-300 mx-auto mb-6" />
            <h2 className="text-2xl font-bold text-gray-800 mb-4">No Classrooms Yet</h2>
            <p className="text-gray-600 mb-6">
              Create your first classroom to start monitoring students
            </p>
            <button
              onClick={() => setShowCreateForm(true)}
              className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:shadow-lg text-white px-8 py-3 rounded-xl inline-flex items-center transition-all font-semibold"
            >
              <Plus className="h-5 w-5 mr-2" /> Create Classroom
            </button>
          </div>
        ) : (
          /* Rooms Grid */
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
            {rooms.map(room => (
              <div 
                key={room._id} 
                className="bg-white rounded-2xl shadow-lg hover:shadow-xl transition-all border-2 border-gray-100 overflow-hidden"
              >
                {/* Room Header */}
                <div className="bg-gradient-to-r from-purple-500 to-indigo-500 p-5 text-white">
                  <div className="flex items-start justify-between mb-3">
                    <div className="text-3xl">📚</div>
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      room.is_active 
                        ? 'bg-green-500 bg-opacity-30 text-green-100' 
                        : 'bg-red-500 bg-opacity-30 text-red-100'
                    }`}>
                      {room.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold mb-1">{room.title}</h3>
                  {/* NOTE: Assuming 'room.subject' is available from the API response now */}
                  <p className="text-purple-100 text-sm">Subject: {room.subject}</p> 
                </div>

                {/* Room Info */}
                <div className="p-5">
                  <div className="space-y-3 mb-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Room Code:</span>
                      <span className="font-bold text-purple-600 text-lg tracking-wider">{room.code}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Students:</span>
                      <span className="font-semibold text-gray-800">
                        {room.allowed_students?.length || 0}/{room.max_students || 20}
                      </span>
                    </div>
                    {/* NOTE: Assuming 'room.has_pdf' and 'room.pdf_name' are available from the API response now */}
                    {room.has_pdf && ( 
                      <div className="flex items-center gap-2 text-xs bg-yellow-50 text-yellow-700 px-3 py-2 rounded-lg">
                        <Upload className="w-4 h-4" />
                        <span className="font-medium truncate">{room.pdf_name}</span>
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="space-y-2">
                    {/* Primary Monitor Button */}
                    <button
                      onClick={() => handleMonitor(room)}
                      className="w-full px-4 py-2.5 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-xl font-semibold hover:shadow-md transition-all flex items-center justify-center gap-2"
                    >
                      <Monitor className="w-4 h-4" />
                      Monitor Room
                    </button>

                    {/* Secondary Actions Grid */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => handleAddStudent(room)}
                        className="px-3 py-2 bg-blue-50 text-blue-700 rounded-lg font-medium hover:bg-blue-100 transition-all flex items-center justify-center gap-1.5 text-sm"
                      >
                        <UserPlus className="w-4 h-4" />
                        Add Student
                      </button>
                      <button
                        onClick={() => handleUploadPdf(room)}
                        className="px-3 py-2 bg-purple-50 text-purple-700 rounded-lg font-medium hover:bg-purple-100 transition-all flex items-center justify-center gap-1.5 text-sm"
                      >
                        <Upload className="w-4 h-4" />
                        Upload PDF
                      </button>
                    </div>

                    {/* Edit and Delete */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => handleEdit(room)}
                        className="px-3 py-2 bg-orange-50 text-orange-700 rounded-lg font-medium hover:bg-orange-100 transition-all flex items-center justify-center gap-1.5 text-sm"
                      >
                        <Edit className="w-4 h-4" />
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(room)}
                        className="px-3 py-2 bg-red-50 text-red-700 rounded-lg font-medium hover:bg-red-100 transition-all flex items-center justify-center gap-1.5 text-sm"
                      >
                        <Trash2 className="w-4 h-4" />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modals */}
      {showAddStudentModal && activeRoom && (
        <AddStudentModal
          room={activeRoom}
          onClose={() => {
            setShowAddStudentModal(false);
            setActiveRoom(null);
          }}
          onStudentAdded={handleStudentAdded}
        />
      )}

      {showUploadPDFModal && activeRoom && (
        <UploadPDFModal
          room={activeRoom}
          onClose={() => {
            setShowUploadPDFModal(false);
            setActiveRoom(null);
          }}
          onPDFUploaded={handlePDFUploaded}
        />
      )}

      {showDeleteModal && activeRoom && (
        <DeleteConfirmModal
          room={activeRoom}
          onClose={() => {
            setShowDeleteModal(false);
            setActiveRoom(null);
          }}
          onConfirm={handleRoomDeleted}
        />
      )}
    </div>
  );
};

export default TeacherDashboard;