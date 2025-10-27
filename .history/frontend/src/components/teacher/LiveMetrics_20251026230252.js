// ============================================
// FILE: /Users/nabin/Desktop/Myapp/frontend/src/components/teacher/LiveMetrics.js
// PURPOSE: Real-time student monitoring during active sessions
// ============================================

import React, { useState, useEffect } from 'react';
import { 
  Eye, Activity, Users, AlertTriangle, CheckCircle, 
  XCircle, TrendingUp, TrendingDown, Video, MessageSquare,
  Play, Pause, Send, Bell
} from 'lucide-react';

const LiveMetrics = ({ roomId, students, sessionActive, onToggleSession }) => {
  const [liveData, setLiveData] = useState(students || []);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [message, setMessage] = useState('');
  const [alerts, setAlerts] = useState([]);

  // Simulate real-time updates
  useEffect(() => {
    if (!sessionActive) return;

    const interval = setInterval(() => {
      setLiveData(prev => prev.map(student => {
        const newPresence = Math.max(40, Math.min(100, student.presence + (Math.random() - 0.5) * 10));
        const newBlinks = Math.floor(15 + Math.random() * 15);
        
        // Generate alerts for low presence or abnormal behavior
        if (newPresence < 60 && student.presence >= 60) {
          setAlerts(prev => [{
            id: Date.now(),
            studentName: student.name,
            type: 'warning',
            message: `${student.name} - Low presence (${Math.round(newPresence)}%)`,
            timestamp: new Date().toISOString()
          }, ...prev.slice(0, 9)]);
        }

        return {
          ...student,
          presence: newPresence,
          blinks: newBlinks,
          lastUpdate: new Date().toISOString()
        };
      }));
    }, 3000);

    return () => clearInterval(interval);
  }, [sessionActive]);

  const getStatusColor = (presence) => {
    if (presence >= 80) return 'text-green-600 bg-green-50 border-green-200';
    if (presence >= 60) return 'text-yellow-600 bg-yellow-50 border-yellow-200';
    return 'text-red-600 bg-red-50 border-red-200';
  };

  const getStatusIcon = (presence) => {
    if (presence >= 80) return <CheckCircle className="w-5 h-5" />;
    if (presence >= 60) return <AlertTriangle className="w-5 h-5" />;
    return <XCircle className="w-5 h-5" />;
  };

  const sendMessage = () => {
    if (!message.trim() || !selectedStudent) return;
    
    console.log('Sending message to', selectedStudent.name, ':', message);
    // TODO: Implement WebSocket message sending
    
    setMessage('');
    alert(`Message sent to ${selectedStudent.name}`);
  };

  const averagePresence = liveData.reduce((sum, s) => sum + s.presence, 0) / liveData.length || 0;
  const activeStudents = liveData.filter(s => s.presence >= 80).length;
  const warningStudents = liveData.filter(s => s.presence >= 60 && s.presence < 80).length;
  const criticalStudents = liveData.filter(s => s.presence < 60).length;

  return (
    <div className="space-y-6">
      {/* Session Control Bar */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl p-6 shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold mb-2">Live Session Monitor</h2>
            <p className="text-blue-100">Room ID: {roomId}</p>
          </div>
          <button
            onClick={onToggleSession}
            className={`px-6 py-3 rounded-xl font-semibold flex items-center gap-2 transition-all ${
              sessionActive 
                ? 'bg-red-500 hover:bg-red-600' 
                : 'bg-green-500 hover:bg-green-600'
            }`}
          >
            {sessionActive ? (
              <>
                <Pause className="w-5 h-5" />
                End Session
              </>
            ) : (
              <>
                <Play className="w-5 h-5" />
                Start Session
              </>
            )}
          </button>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-gray-100">
          <div className="flex items-center justify-between mb-2">
            <Users className="w-8 h-8 text-blue-600" />
            <TrendingUp className="w-5 h-5 text-green-500" />
          </div>
          <div className="text-3xl font-bold text-gray-800">{liveData.length}</div>
          <div className="text-sm text-gray-500">Total Students</div>
        </div>

        <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-green-100">
          <div className="flex items-center justify-between mb-2">
            <CheckCircle className="w-8 h-8 text-green-600" />
            <span className="text-xs text-green-600 font-semibold">Active</span>
          </div>
          <div className="text-3xl font-bold text-green-600">{activeStudents}</div>
          <div className="text-sm text-gray-500">High Engagement</div>
        </div>

        <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-yellow-100">
          <div className="flex items-center justify-between mb-2">
            <AlertTriangle className="w-8 h-8 text-yellow-600" />
            <span className="text-xs text-yellow-600 font-semibold">Warning</span>
          </div>
          <div className="text-3xl font-bold text-yellow-600">{warningStudents}</div>
          <div className="text-sm text-gray-500">Moderate Engagement</div>
        </div>

        <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-red-100">
          <div className="flex items-center justify-between mb-2">
            <XCircle className="w-8 h-8 text-red-600" />
            <span className="text-xs text-red-600 font-semibold">Critical</span>
          </div>
          <div className="text-3xl font-bold text-red-600">{criticalStudents}</div>
          <div className="text-sm text-gray-500">Low Engagement</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Student List */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-lg border-2 border-gray-100 p-6">
          <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
            <Activity className="w-6 h-6 text-blue-600" />
            Student Status
          </h3>
          
          <div className="space-y-3 max-h-[600px] overflow-y-auto">
            {liveData.map(student => (
              <div
                key={student.id}
                onClick={() => setSelectedStudent(student)}
                className={`p-4 rounded-xl border-2 transition-all cursor-pointer ${
                  selectedStudent?.id === student.id 
                    ? 'border-blue-500 bg-blue-50' 
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white font-bold">
                        {student.name.charAt(0)}
                      </div>
                      <div>
                        <h4 className="font-semibold text-gray-800">{student.name}</h4>
                        <p className="text-xs text-gray-500">Page {student.page || '-'}</p>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-3 gap-3 mt-3">
                      <div className="text-center">
                        <div className={`text-lg font-bold ${
                          student.presence >= 80 ? 'text-green-600' : 
                          student.presence >= 60 ? 'text-yellow-600' : 'text-red-600'
                        }`}>
                          {Math.round(student.presence)}%
                        </div>
                        <div className="text-xs text-gray-500">Presence</div>
                      </div>
                      <div className="text-center">
                        <div className="text-lg font-bold text-blue-600">
                          {student.blinks}
                        </div>
                        <div className="text-xs text-gray-500">Blinks/min</div>
                      </div>
                      <div className="text-center">
                        <div className={`text-lg font-bold ${
                          student.posture === 'good' ? 'text-green-600' : 'text-orange-600'
                        }`}>
                          {student.posture === 'good' ? '✓' : '⚠'}
                        </div>
                        <div className="text-xs text-gray-500 capitalize">{student.posture}</div>
                      </div>
                    </div>
                  </div>
                  
                  <div className={`p-2 rounded-lg ${getStatusColor(student.presence)}`}>
                    {getStatusIcon(student.presence)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Alerts & Messaging Panel */}
        <div className="space-y-6">
          {/* Quick Message */}
          {selectedStudent && (
            <div className="bg-white rounded-xl shadow-lg border-2 border-gray-100 p-6">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-purple-600" />
                Message {selectedStudent.name}
              </h3>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Type your message..."
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none resize-none"
                rows={3}
              />
              <button
                onClick={sendMessage}
                className="w-full mt-3 px-4 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl font-semibold hover:shadow-lg transition-all flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                Send Message
              </button>
            </div>
          )}

          {/* Alerts */}
          <div className="bg-white rounded-xl shadow-lg border-2 border-gray-100 p-6">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Bell className="w-5 h-5 text-orange-600" />
              Recent Alerts
              {alerts.length > 0 && (
                <span className="ml-auto bg-red-500 text-white text-xs px-2 py-1 rounded-full">
                  {alerts.length}
                </span>
              )}
            </h3>
            
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {alerts.length === 0 ? (
                <p className="text-center text-gray-500 py-8">No alerts yet</p>
              ) : (
                alerts.map(alert => (
                  <div
                    key={alert.id}
                    className="p-3 rounded-lg bg-yellow-50 border-l-4 border-yellow-500"
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-yellow-600 mt-0.5" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-800">{alert.message}</p>
                        <p className="text-xs text-gray-500 mt-1">
                          {new Date(alert.timestamp).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveMetrics;