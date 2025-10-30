/**
 * FILE PATH: frontend/src/components/student/StudySession.js
 * ✅ OPTIMIZED: PDF takes full width, floating metrics panel with hide/show
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import StudentPDFViewer from './StudentPDFViewer';
import WebcamMonitor from './WebcamMonitor';
import MetricsPanel from './MetricsPanel';
import { sessionsAPI } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2 } from 'lucide-react';

const StudySession = ({ 
  documentId, 
  room,
  onSessionComplete
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [activeSession, setActiveSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isWebcamActive, setIsWebcamActive] = useState(false);
  const [metrics, setMetrics] = useState({});

  // ✅ NEW: Panel visibility states
  const [showPanel, setShowPanel] = useState(true);
  const [isPanelExpanded, setIsPanelExpanded] = useState(false);

  const sessionId = activeSession?._id;
  const documentPath = activeSession?.document_path; 
  const sessionStartTime = useMemo(() => activeSession ? new Date(activeSession.start_time).getTime() : Date.now(), [activeSession]);

  // Session Initialization
  useEffect(() => {
    if (!user || !documentId) {
      setError('User or document not defined.');
      setLoading(false);
      return;
    }

    const startSession = async () => {
      try {
        setLoading(true);
        const response = await sessionsAPI.startSession({
          document_id: documentId,
          room_id: room?._id,
          student_id: user._id,
        });
        
        setActiveSession(response.session);
        setLoading(false);
      } catch (err) {
        console.error('Error starting session:', err);
        setError('Failed to start study session.');
        setLoading(false);
      }
    };

    startSession();
  }, [user, documentId, room]);

  // Session Termination Handler
  const handleEndSession = useCallback(async () => {
    if (!sessionId) return;
    
    if (!window.confirm('Are you sure you want to end your study session?')) return;

    try {
      const response = await sessionsAPI.endSession(sessionId);

      if (onSessionComplete) {
        onSessionComplete(response.session);
      }

      navigate(`/student/analytics/session/${sessionId}`);
    } catch (err) {
      console.error('Error ending session:', err);
      alert('Failed to end session. Please try again.');
    }
  }, [sessionId, navigate, onSessionComplete]);

  // Handle metrics updates from WebcamMonitor
  const handleMetricsUpdate = useCallback((newMetrics) => {
    setMetrics(newMetrics);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 text-white flex justify-center items-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="mt-4 text-gray-400">Starting session and loading document...</p>
        </div>
      </div>
    );
  }

  if (error || !documentPath || !sessionId) {
    return (
      <div className="min-h-screen bg-gray-900 text-red-400 flex justify-center items-center">
        <div className="text-center">
          <p className="text-xl mb-4">Error: {error || 'Invalid session data or document path.'}</p>
          <button 
            onClick={() => navigate('/student/dashboard')}
            className="px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 flex flex-col relative">
      {/* Top bar */}
      <div className="flex justify-between items-center bg-gray-800 text-white p-3 shadow-md z-10">
        <h2 className="text-lg font-semibold">
          {room ? `${room.title} - Guided Study` : 'Self Study Session'}
        </h2>
        <div className="flex items-center space-x-4">
          <button
            onClick={() => setShowPanel(!showPanel)}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors flex items-center gap-2"
          >
            {showPanel ? (
              <>
                <ChevronRight className="h-4 w-4" />
                Hide Metrics
              </>
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" />
                Show Metrics
              </>
            )}
          </button>
          <button
            onClick={handleEndSession}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
          >
            End Session
          </button>
        </div>
      </div>

      {/* Main content - PDF takes full width */}
      <div className="flex-1 relative overflow-hidden">
        {/* PDF Viewer - Full Width */}
        <div className="absolute inset-0 overflow-auto">
          <StudentPDFViewer 
            sessionId={sessionId} 
            documentPath={documentPath} 
          />
        </div>

        {/* ✅ Floating Metrics Panel - Right Side */}
        {showPanel && (
          <div 
            className={`absolute top-4 right-4 bottom-4 bg-gray-900 rounded-xl shadow-2xl border border-gray-700 transition-all duration-300 z-20 ${
              isPanelExpanded ? 'w-[600px]' : 'w-[380px]'
            }`}
            style={{
              maxHeight: 'calc(100vh - 120px)',
            }}
          >
            {/* Panel Header */}
            <div className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white p-3 rounded-t-xl flex items-center justify-between">
              <h3 className="font-semibold text-sm">Live Monitoring</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsPanelExpanded(!isPanelExpanded)}
                  className="p-1.5 hover:bg-white/20 rounded-lg transition-colors"
                  title={isPanelExpanded ? "Collapse" : "Expand"}
                >
                  {isPanelExpanded ? (
                    <Minimize2 className="h-4 w-4" />
                  ) : (
                    <Maximize2 className="h-4 w-4" />
                  )}
                </button>
                <button
                  onClick={() => setShowPanel(false)}
                  className="p-1.5 hover:bg-white/20 rounded-lg transition-colors"
                  title="Close"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Panel Content */}
            <div className="flex flex-col h-[calc(100%-48px)] overflow-hidden">
              {/* Webcam Monitor - Compact */}
              <div className="p-3 border-b border-gray-700 bg-gray-800">
                <WebcamMonitor 
                  sessionId={sessionId} 
                  className="w-full"
                  showControls={true}
                  autoStart={true}
                  onMetricsUpdate={handleMetricsUpdate}
                  onProcessingChange={setIsWebcamActive}
                />
              </div>

              {/* Metrics Panel - Scrollable */}
              <div className="flex-1 overflow-y-auto">
                <MetricsPanel 
                  sessionId={sessionId}
                  startTime={sessionStartTime}
                  isWebcamActive={isWebcamActive}
                  metrics={metrics}
                />
              </div>
            </div>
          </div>
        )}

        {/* ✅ Show Panel Button (when hidden) */}
        {!showPanel && (
          <button
            onClick={() => setShowPanel(true)}
            className="fixed top-20 right-4 bg-purple-600 hover:bg-purple-700 text-white p-3 rounded-l-xl shadow-lg transition-all z-20 flex items-center gap-2"
            title="Show Metrics Panel"
          >
            <ChevronLeft className="h-5 w-5" />
            <span className="text-sm font-medium">Show Metrics</span>
          </button>
        )}
      </div>

      {/* ✅ OPTIONAL: Quick Stats Bar at Bottom (when panel is hidden) */}
      {!showPanel && metrics.engagementScore !== undefined && (
        <div className="bg-gray-800 border-t border-gray-700 p-2 flex items-center justify-around text-white text-xs z-10">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span>Engagement: {Math.round(metrics.engagementScore)}%</span>
          </div>
          <div className="flex items-center gap-2">
            <span>Posture: {Math.round(metrics.postureScore)}/100</span>
          </div>
          <div className="flex items-center gap-2">
            <span>Attention: {metrics.lookingAtScreen ? '✓ Focused' : '✗ Away'}</span>
          </div>
          <div className="flex items-center gap-2">
            <span>Blinks: {metrics.blinkRate}/min</span>
          </div>
          <button
            onClick={() => setShowPanel(true)}
            className="px-3 py-1 bg-purple-600 hover:bg-purple-700 rounded text-xs transition-colors"
          >
            Show Details
          </button>
        </div>
      )}
    </div>
  );
};

export default StudySession;