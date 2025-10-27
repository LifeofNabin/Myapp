// frontend/src/components/teacher/LiveMetrics.js
import React, { useState, useEffect, useRef, useCallback } from 'react';
import io from 'socket.io-client';
import axios from 'axios';
import {
  Users,
  Activity,
  TrendingUp,
  AlertTriangle,
  FileText,
  Send,
  Download,
  RefreshCw
} from 'lucide-react';
import { Line, Bar, Pie } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const LiveMetrics = ({ room, onBack }) => {
  const [students, setStudents] = useState([]);
  const [metrics, setMetrics] = useState({});
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState({
    attention: { labels: [], datasets: [] },
    pageActivity: { labels: [], datasets: [] },
    posture: { labels: [], datasets: [] }
  });

  const socketRef = useRef(null);

  // ----------------- FETCH STUDENTS -----------------
  const fetchStudents = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/rooms/${room._id}/students`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setStudents(response.data);
    } catch (error) {
      console.error('Error fetching students:', error);
    } finally {
      setLoading(false);
    }
  }, [room._id]);

  // ----------------- INITIALIZE SOCKET -----------------
  const initializeSocket = useCallback(() => {
    socketRef.current = io(process.env.REACT_APP_SOCKET_URL, {
      auth: { token: localStorage.getItem('token') }
    });

    socketRef.current.emit('joinRoom', room._id);

    socketRef.current.on('studentMetrics', (data) => {
      setMetrics(prev => ({
        ...prev,
        [data.studentId]: data.metrics
      }));
    });

    socketRef.current.on('studentJoined', () => {
      fetchStudents();
    });

    socketRef.current.on('studentLeft', () => {
      fetchStudents();
    });
  }, [room._id, fetchStudents]);

  // ----------------- FETCH METRICS -----------------
  const fetchMetrics = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/rooms/${room._id}/metrics`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMetrics(response.data);
    } catch (error) {
      console.error('Error fetching metrics:', error);
    }
  }, [room._id]);

  // ----------------- UPDATE CHART DATA -----------------
  const updateCharts = useCallback(() => {
    const studentIds = Object.keys(metrics);
    const now = new Date();
    const last10Minutes = Array.from({ length: 10 }, (_, i) => {
      const time = new Date(now - (9 - i) * 60000);
      return time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    });

    const attentionData = {
      labels: last10Minutes,
      datasets: studentIds.slice(0, 5).map((id, index) => {
        const student = students.find(s => s._id === id);
        const colors = ['#8B5CF6', '#3B82F6', '#10B981', '#F59E0B', '#EF4444'];
        return {
          label: student?.name || 'Unknown',
          data: Array.from({ length: 10 }, () => Math.random() * 40 + 60),
          borderColor: colors[index],
          backgroundColor: colors[index] + '20',
          tension: 0.4,
          fill: true
        };
      })
    };

    const pageData = {
      labels: ['Page 1-5', 'Page 6-10', 'Page 11-15', 'Page 16-20', 'Page 21+'],
      datasets: [{
        label: 'Time Spent (minutes)',
        data: [12, 19, 15, 8, 6],
        backgroundColor: [
          'rgba(139, 92, 246, 0.8)',
          'rgba(59, 130, 246, 0.8)',
          'rgba(16, 185, 129, 0.8)',
          'rgba(245, 158, 11, 0.8)',
          'rgba(239, 68, 68, 0.8)'
        ]
      }]
    };

    const postureData = {
      labels: ['Good', 'Slouching', 'Leaning', 'Unknown'],
      datasets: [{
        data: [45, 25, 20, 10],
        backgroundColor: [
          'rgba(16, 185, 129, 0.8)',
          'rgba(245, 158, 11, 0.8)',
          'rgba(239, 68, 68, 0.8)',
          'rgba(156, 163, 175, 0.8)'
        ]
      }]
    };

    setChartData({
      attention: attentionData,
      pageActivity: pageData,
      posture: postureData
    });
  }, [metrics, students]);

  // ----------------- EFFECTS -----------------
  useEffect(() => {
    initializeSocket();
    fetchStudents();
    fetchMetrics();

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [initializeSocket, fetchStudents, fetchMetrics]);

  useEffect(() => {
    if (Object.keys(metrics).length > 0) {
      updateCharts();
    }
  }, [metrics, updateCharts]);

  // ----------------- MESSAGING -----------------
  const sendMessage = async () => {
    if (!message.trim()) return;

    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${process.env.REACT_APP_API_URL}/api/rooms/${room._id}/send-message`,
        {
          message,
          recipientId: selectedStudent?._id
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      socketRef.current.emit('teacherMessage', {
        roomId: room._id,
        studentId: selectedStudent?._id,
        message
      });

      setMessage('');
      alert('Message sent successfully');
    } catch (error) {
      alert('Failed to send message');
    }
  };

  // ----------------- REPORT DOWNLOAD -----------------
  const downloadReport = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/rooms/${room._id}/export-report`,
        {
          headers: { Authorization: `Bearer ${token}` },
          responseType: 'blob'
        }
      );

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${room.title}-report.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      alert('Failed to download report');
    }
  };

  // ----------------- STATUS STYLING -----------------
  const getStatusColor = (status) => {
    if (status === 'active' || status === 'Present' || status === 'Good posture') {
      return 'text-green-500';
    }
    if (status === 'inactive' || status === 'Absent') {
      return 'text-red-500';
    }
    return 'text-yellow-500';
  };

  const getStatusBadge = (status) => {
    if (status === 'active' || status === 'Present') {
      return 'bg-green-100 text-green-700';
    }
    if (status === 'inactive' || status === 'Absent') {
      return 'bg-red-100 text-red-700';
    }
    return 'bg-yellow-100 text-yellow-700';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-purple-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading live metrics...</p>
        </div>
      </div>
    );
  }

  // ----------------- RENDER -----------------
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 p-8">
      <div className="max-w-7xl mx-auto">
        {/* ---------- Header ---------- */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center">
            <button
              onClick={onBack}
              className="mr-4 p-2 hover:bg-white rounded-full"
            >
              ← Back
            </button>
            <div>
              <h1 className="text-3xl font-bold text-gray-800">{room.title}</h1>
              <p className="text-gray-600 flex items-center mt-1">
                <Activity className="h-4 w-4 mr-2" />
                Live Monitoring Dashboard
              </p>
            </div>
          </div>
          <div className="flex space-x-3">
            <button
              onClick={fetchMetrics}
              className="flex items-center px-4 py-2 bg-white rounded-lg shadow hover:shadow-md transition-shadow"
            >
              <RefreshCw className="h-5 w-5 mr-2 text-purple-600" />
              Refresh
            </button>
            <button
              onClick={downloadReport}
              className="flex items-center px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
            >
              <Download className="h-5 w-5 mr-2" />
              Export Report
            </button>
          </div>
        </div>

        {/* ---------- Metrics Cards ---------- */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-md p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Active Students</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">
                  {students.filter(s => metrics[s._id]?.presence === 'Present').length}
                </p>
              </div>
              <Users className="h-12 w-12 text-green-500 opacity-80" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Avg Engagement</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">87%</p>
              </div>
              <TrendingUp className="h-12 w-12 text-blue-500 opacity-80" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Highlights</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">142</p>
              </div>
              <FileText className="h-12 w-12 text-purple-500 opacity-80" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Alerts</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">3</p>
              </div>
              <AlertTriangle className="h-12 w-12 text-orange-500 opacity-80" />
            </div>
          </div>
        </div>

        {/* ---------- Charts Section ---------- */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-md p-6">
            <h2 className="text-lg font-semibold mb-4">Attention (%)</h2>
            <Line data={chartData.attention} />
          </div>

          <div className="bg-white rounded-xl shadow-md p-6">
            <h2 className="text-lg font-semibold mb-4">Page Activity</h2>
            <Bar data={chartData.pageActivity} />
          </div>

          <div className="bg-white rounded-xl shadow-md p-6">
            <h2 className="text-lg font-semibold mb-4">Posture Status</h2>
            <Pie data={chartData.posture} />
          </div>
        </div>

        {/* ---------- Students List and Messaging ---------- */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-md p-6 col-span-1 md:col-span-3">
            <h2 className="text-lg font-semibold mb-4">Students</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr>
                    <th className="py-2">Name</th>
                    <th className="py-2">Presence</th>
                    <th className="py-2">Attention</th>
                    <th className="py-2">Posture</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map(student => (
                    <tr
                      key={student._id}
                      className={`cursor-pointer hover:bg-gray-50 ${selectedStudent?._id === student._id ? 'bg-gray-100' : ''}`}
                      onClick={() => setSelectedStudent(student)}
                    >
                      <td className="py-2">{student.name}</td>
                      <td className={`py-2 font-semibold ${getStatusColor(metrics[student._id]?.presence)}`}>
                        {metrics[student._id]?.presence || 'Unknown'}
                      </td>
                      <td className="py-2">{metrics[student._id]?.attention || '-'}</td>
                      <td className="py-2">{metrics[student._id]?.posture || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedStudent && (
              <div className="mt-6">
                <h3 className="text-md font-semibold mb-2">Send Message to {selectedStudent.name}</h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    className="flex-1 border rounded-lg p-2"
                    value={message}
                    onChange={e => setMessage(e.target.value)}
                  />
                  <button
                    className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
                    onClick={sendMessage}
                  >
                    <Send className="h-5 w-5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveMetrics;
