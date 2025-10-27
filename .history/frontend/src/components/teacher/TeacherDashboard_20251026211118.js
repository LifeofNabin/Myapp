// frontend/src/components/teacher/TeacherDashboard.js

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
// 🛑 REMOVE: import axios from 'axios';
import { Users, Plus, Edit, Trash2 } from 'lucide-react';
import RoomCreation from './RoomCreation';
import LiveMetrics from './LiveMetrics';
// ✅ ADD: Import all necessary API services
import { authAPI, roomsAPI } from '../../services/api'; 
// NOTE: Assuming roomsAPI is defined in your services/api.js

const TeacherDashboard = ({ user: initialUser, onLogout }) => {
  const navigate = useNavigate();
  // Use the user passed down from App.js as initial state
  const [user, setUser] = useState(initialUser); 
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
  const [loading, setLoading] = useState(!initialUser); // Only load if initialUser is null

  useEffect(() => {
    // We only need to fetch user data if App.js failed to pass it down 
    // (e.g., direct access or refresh, though App.js usually handles this).
    if (!initialUser) {
        fetchUserData();
    } else {
        setLoading(false);
    }
    fetchRooms();
  }, [initialUser]);

  const fetchUserData = async () => {
    try {
      // ✅ FIX 1: Use authAPI to fetch the user
      const response = await authAPI.getCurrentUser();
      setUser(response.data.user); // Assuming the response format is { user: {...} }
    } catch (error) {
      console.error('Error fetching user:', error);
      // If fetching fails, force log out
      onLogout(); 
      navigate('/login');
    }
  };

  const fetchRooms = async () => {
    try {
      // ✅ FIX 2: Use the roomsAPI for authenticated room fetching
      const response = await roomsAPI.getRooms(); // Assuming roomsAPI has a method like getRooms
      setRooms(response.data);
    } catch (error) {
      console.error('Error fetching rooms:', error);
    } finally {
      setLoading(false);
    }
  };

  // ... (handleInputChange, handleScheduleChange, handleDayToggle, resetForm are fine)
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        maxParticipants: parseInt(formData.maxParticipants)
      };

      // ✅ FIX 3 & 4: Use roomsAPI methods for POST/PUT/DELETE
      if (editingRoom) {
        await roomsAPI.updateRoom(editingRoom._id, payload);
      } else {
        await roomsAPI.createRoom(payload); 
      }

      setShowCreateForm(false);
      setEditingRoom(null);
      resetForm();
      fetchRooms();
    } catch (error) {
      console.error('Error saving room:', error);
    }
  };

  const handleDelete = async (roomId) => {
    if (!window.confirm('Are you sure you want to delete this room?')) return;

    try {
      // ✅ FIX 5: Use roomsAPI.deleteRoom
      await roomsAPI.deleteRoom(roomId); 
      fetchRooms();
    } catch (error) {
      console.error('Error deleting room:', error);
    }
  };

  const handleEdit = (room) => {
    setEditingRoom(room);
    // ... (rest of handleEdit is fine)
    setShowCreateForm(true);
  };

  const handleMonitor = (room) => {
    setSelectedRoom(room);
  };

  const onBack = () => {
    setSelectedRoom(null);
  };

  if (loading) {
    // ... (loading state is fine)
  }

  if (showCreateForm) {
    // ... (RoomCreation is fine)
  }

  if (selectedRoom) {
    return <LiveMetrics room={selectedRoom} onBack={onBack} />;
  }

  // ... (The rest of the rendering logic is fine)

  return (
    // The main JSX goes here (using 'user' state)
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 p-8">
      {/* ... Dashboard content using {user?.name} etc. ... */}
    </div>
  );
};

export default TeacherDashboard;