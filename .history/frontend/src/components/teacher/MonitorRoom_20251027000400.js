// frontend/src/components/teacher/MonitorRoom.js
import React, { useState, useEffect } from 'react';
import io from 'socket.io-client';
import { roomsAPI } from '../../services/api';

const MonitorRoom = ({ room, onBack }) => {
  const [students, setStudents] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [activeTab, setActiveTab] = useState('live'); // 'live' or 'history'

  useEffect(() => {
    fetchRoomStudents();
    fetchRoomHistory();

    const socket = io(process.env.REACT_APP_BACKEND_URL || 'http://localhost:5001');
    socket.emit('joinRoom', room._id);

    socket.on('student-update', data => setStudents(data.students));

    return () => socket.disconnect();
  }, [room._id]);

  const fetchRoomStudents = async () => {
    try {
      const res = await roomsAPI.getRoom(room._id);
      setStudents(res.data.room.allowed_students);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchRoomHistory = async () => {
    try {
      const res = await roomsAPI.getRoomHistory(room._id);
      setSessions(res.data.sessions);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="min-h-screen p-6 bg-gray-50">
      <button
        className="mb-4 px-4 py-2 bg-purple-600 text-white rounded"
        onClick={onBack}
      >
        ← Back
      </button>

      <h2 className="text-2xl font-bold mb-4">{room.title} - Monitor</h2>

      {/* Tabs */}
      <div className="mb-4 flex gap-4">
        <button
          className={`px-4 py-2 rounded ${activeTab==='live'?'bg-purple-600 text-white':'bg-gray-200'}`}
          onClick={() => setActiveTab('live')}
        >
          Live Metrics
        </button>
        <button
          className={`px-4 py-2 rounded ${activeTab==='history'?'bg-purple-600 text-white':'bg-gray-200'}`}
          onClick={() => setActiveTab('history')}
        >
          Historical Report
        </button>
      </div>

      {activeTab === 'live' && (
        <div className="bg-white shadow rounded p-4">
          <h3 className="font-semibold mb-2">Live Students</h3>
          {students.length === 0 ? <p>No students present</p> : (
            <table className="w-full text-left border">
              <thead>
                <tr>
                  <th className="border px-2 py-1">Name</th>
                  <th className="border px-2 py-1">Email</th>
                  <th className="border px-2 py-1">Webcam Active</th>
                  <th className="border px-2 py-1">Present</th>
                </tr>
              </thead>
              <tbody>
                {students.map(s => (
                  <tr key={s._id}>
                    <td className="border px-2 py-1">{s.name}</td>
                    <td className="border px-2 py-1">{s.email}</td>
                    <td className="border px-2 py-1">{s.webcam ? '✅' : '❌'}</td>
                    <td className="border px-2 py-1">{s.present ? '✅' : '❌'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div className="bg-white shadow rounded p-4">
          <h3 className="font-semibold mb-2">Historical Sessions</h3>
          {sessions.length === 0 ? <p>No past sessions</p> : (
            <table className="w-full text-left border">
              <thead>
                <tr>
                  <th className="border px-2 py-1">Date</th>
                  <th className="border px-2 py-1">Duration (min)</th>
                  <th className="border px-2 py-1">Students Present</th>
                  <th className="border px-2 py-1">PDF Uploaded</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map(s => (
                  <tr key={s._id}>
                    <td className="border px-2 py-1">{new Date(s.start_time).toLocaleString()}</td>
                    <td className="border px-2 py-1">{s.duration}</td>
                    <td className="border px-2 py-1">{s.students_present}/{s.total_students}</td>
                    <td className="border px-2 py-1">{s.pdf_name || 'N/A'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
};

export default MonitorRoom;
