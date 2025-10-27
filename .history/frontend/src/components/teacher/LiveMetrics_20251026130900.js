import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import axios from 'axios';
import {
  Users,
  Activity,
  Eye,
  TrendingUp,
  AlertTriangle,
  Clock,
  FileText,
  Send,
  Download,
  RefreshCw,
  X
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

  useEffect(() => {
    initializeSocket();
    fetchStudents();
    fetchMetrics();

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, []);

  useEffect(() => {
    if (Object.keys(metrics).length > 0) {
      updateCharts();
    }
  }, [metrics]);

  const initializeSocket = () => {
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

    socketRef.current.on('studentJoined', (data) => {
      fetchStudents();
    });

    socketRef.current.on('studentLeft', (data) => {
      fetchStudents();
    });
  };

  const fetchStudents = async () => {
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
  };

  const fetchMetrics = async () => {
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
  };

  const updateCharts = () => {
    const studentIds = Object.keys(metrics);
    const now = new Date();
    const last10Minutes = Array.from({ length: 10 }, (_, i) => {
      const time = new Date(now - (9 - i) * 60000);
      return time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    });

    // Attention Chart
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

    // Page Activity Chart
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

    // Posture Distribution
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
  };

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

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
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

        {/* Overview Stats */}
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

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Student List */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-md p-6">
              <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                <Users className="h-5 w-5 mr-2 text-purple-600" />
                Students ({students.length})
              </h3>

              <div className="space-y-3 max-h-[600px] overflow-y-auto">
                {students.map((student) => {
                  const studentMetrics = metrics[student._id] || {};
                  const isActive = studentMetrics.presence === 'Present';
                  
                  return (
                    <div
                      key={student._id}
                      onClick={() => setSelectedStudent(student)}
                      className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                        selectedStudent?._id === student._id
                          ? 'border-purple-600 bg-purple-50'
                          : 'border-gray-200 hover:border-purple-300'
                      }`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center">
                          <div className={`h-10 w-10 rounded-full flex items-center justify-center text-white font-semibold mr-3 ${
                            isActive ? 'bg-green-500' : 'bg-gray-400'
                          }`}>
                            {student.name.charAt(0)}
                          </div>
                          <div>
                            <p className="font-semibold text-gray-800">{student.name}</p>
                            <p className="text-xs text-gray-500">{student.email}</p>
                          </div>
                        </div>
                        <span className={`text-xs px-2 py-1 rounded-full ${getStatusBadge(studentMetrics.presence)}`}>
                          {studentMetrics.presence || 'Unknown'}
                        </span>
                      </div>

                      {isActive && (
                        <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
                          <div className="bg-gray-50 rounded p-2">
                            <p className="text-gray-600">Posture</p>
                            <p className={`font-semibold ${getStatusColor(studentMetrics.posture)}`}>
                              {studentMetrics.posture || 'N/A'}
                            </p>
                          </div>
                          <div className="bg-gray-50 rounded p-2">
                            <p className="text-gray-600">Highlights</p>
                            <p className="font-semibold text-gray-800">
                              {studentMetrics.highlightCount || 0}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Send Message */}
              <div className="mt-6 pt-6 border-t">
                <h4 className="text-sm font-semibold text-gray-700 mb-3">
                  Send Message {selectedStudent && `to ${selectedStudent.name}`}
                </h4>
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Type a message..."
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
                    onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                  />
                  <button
                    onClick={sendMessage}
                    disabled={!message.trim()}
                    className="p-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                  >
                    <Send className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Charts and Analytics */}
          <div className="lg:col-span-2 space-y-6">
            {/* Attention Over Time */}
            <div className="bg-white rounded-xl shadow-md p-6">
              <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                <TrendingUp className="h-5 w-5 mr-2 text-purple-600" />
                Attention Levels Over Time
              </h3>
              <div className="h-64">
                <Line
                  data={chartData.attention}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: { position: 'bottom' },
                      tooltip: { mode: 'index', intersect: false }
                    },
                    scales: {
                      y: {
                        beginAtZero: true,
                        max: 100,
                        title: { display: true, text: 'Engagement %' }
                      }
                    }
                  }}
                />
              </div>
            </div>

            {/* Page Activity and Posture */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl shadow-md p-6">
                <h3 className="text-lg font-bold text-gray-800 mb-4">Page Activity</h3>
                <div className="h-64">
                  <Bar
                    data={chartData.pageActivity}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } }
                    }}
                  />
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-md p-6">
                <h3 className="text-lg font-bold text-gray-800 mb-4">Posture Distribution</h3>
                <div className="h-64">
                  <Pie
                    data={chartData.posture}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { position: 'bottom' } }
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Recent Alerts */}
            <div className="bg-white rounded-xl shadow-md p-6">
              <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                <AlertTriangle className="h-5 w-5 mr-2 text-orange-600" />
                Recent Alerts
              </h3>
              <div className="space-y-3">
                <div className="flex items-start p-3 bg-red-50 border border-red-200 rounded-lg">
                  <AlertTriangle className="h-5 w-5 text-red-600 mr-3 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-red-800">Student absent for 2 minutes</p>
                    <p className="text-xs text-red-600 mt-1">John Doe • 3 minutes ago</p>
                  </div>
                </div>

                <div className="flex items-start p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <AlertTriangle className="h-5 w-5 text-yellow-600 mr-3 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-yellow-800">Poor posture detected</p>
                    <p className="text-xs text-yellow-600 mt-1">Jane Smith • 5 minutes ago</p>
                  </div>
                </div>

                <div className="flex items-start p-3 bg-orange-50 border border-orange-200 rounded-lg">
                  <AlertTriangle className="h-5 w-5 text-orange-600 mr-3 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-orange-800">Phone detected</p>
                    <p className="text-xs text-orange-600 mt-1">Mike Johnson • 8 minutes ago</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveMetrics;