import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI, roomsAPI } from '../../services/api'; 
import { Users, Plus } from 'lucide-react';
import RoomCreation from './RoomCreation';
import LiveMetrics from './LiveMetrics';

const TeacherDashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [loading, setLoading] = useState(true);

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
      const roomsArray = Array.isArray(response.data) ? response.data : response.data.rooms || [];
      setRooms(roomsArray);
    } catch (error) {
      console.error('Error fetching rooms:', error);
      setRooms([]);
    } finally {
      setLoading(false);
    }
  };

  const handleRoomCreated = (newRoom) => {
    setRooms(prev => [newRoom, ...prev]);
    setShowCreateForm(false);
  };

  const handleCloseCreateForm = () => setShowCreateForm(false);
  const handleMonitor = (room) => setSelectedRoom(room);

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

  // Dummy handlers for demo (implement properly)
  const handleAddStudent = (room) => alert(`Add student for ${room.title}`);
  const handleUploadPdf = (room) => alert(`Upload PDF for ${room.title}`);
  const handleEdit = (room) => alert(`Edit ${room.title}`);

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
    return <RoomCreation onClose={handleCloseCreateForm} onRoomCreated={handleRoomCreated} />;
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
              <div key={room._id} className="bg-white rounded-2xl shadow-lg p-6 hover:shadow-xl transition-shadow">
                <div className="flex justify-between items-start mb-4">
                  {/* Room Info */}
                  <div>
                    <h3 className="text-2xl font-bold text-gray-800 mb-1">{room.title}</h3>
                    <p className="text-gray-600 mb-1">Subject: <span className="font-medium">{room.subject}</span></p>
                    <div className="flex flex-wrap gap-2 text-sm text-gray-600 mt-1">
                      <span className="bg-purple-50 text-purple-700 px-2 py-1 rounded-full font-medium">Code: {room.code}</span>
                      <span className="bg-green-50 text-green-700 px-2 py-1 rounded-full font-medium">
                        Students: {room.allowed_students.length}/{room.max_students}
                      </span>
                      <span className={`px-2 py-1 rounded-full font-medium ${room.is_active ? 'bg-blue-50 text-blue-700' : 'bg-red-50 text-red-700'}`}>
                        {room.is_active ? 'Active' : 'Inactive'}
                      </span>
                      {room.has_pdf && (
                        <span className="bg-yellow-50 text-yellow-700 px-2 py-1 rounded-full font-medium">
                          PDF: {room.pdf_name}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-col space-y-2">
                    <button
                      onClick={() => handleMonitor(room)}
                      className="flex items-center px-3 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                    >
                      Monitor
                    </button>
                    <button
                      onClick={() => handleAddStudent(room)}
                      className="flex items-center px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                    >
                      Add Student
                    </button>
                    <button
                      onClick={() => handleUploadPdf(room)}
                      className="flex items-center px-3 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 transition-colors"
                    >
                      Upload PDF
                    </button>
                    <button
                      onClick={() => handleEdit(room)}
                      className="flex items-center px-3 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(room._id)}
                      className="flex items-center px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default TeacherDashboard;
