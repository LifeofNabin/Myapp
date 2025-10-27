import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  BookOpen, Plus, LogOut, Calendar, Target, 
  Users, Bell, FileText 
} from 'lucide-react'; // removed Clock, TrendingUp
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

  const loadData = useCallback(async () => {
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
  }, []);

  const setupSocketListeners = useCallback(() => {
    socketService.connect();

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

    rooms.forEach((room) => {
      socketService.joinRoom(room._id);
    });
  }, [rooms, loadData]);

  useEffect(() => {
    loadData();
    setupSocketListeners();

    return () => {
      socketService.off('notification');
      socketService.off('pdf-uploaded');
    };
  }, [loadData, setupSocketListeners]); // added dependencies

  // ...rest of your code remains the same
};

export default StudentDashboard;
