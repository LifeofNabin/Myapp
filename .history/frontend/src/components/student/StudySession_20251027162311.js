/**
 * FILE PATH: frontend/src/components/student/StudySession.js
 * * Main container component for the student study experience.
 * Manages the session lifecycle (start/end) and coordinates props for 
 * the PDF Viewer, Webcam, and Metrics components.
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom'; // For redirection after session end
import StudentPDFViewer from './StudentPDFViewer';
import WebcamMonitor from './WebcamMonitor';
import MetricsPanel from './MetricsPanel'; // ⭐️ NEW IMPORT
import { sessionsAPI } from '../../services/api'; // ⭐️ NEW IMPORT: API to start/end session
import { useAuth } from '../../hooks/useAuth'; // Assuming an auth hook exists

const StudySession = ({ 
  documentId, 
  room, // Can be null for self-study
  onSessionComplete // Prop to inform parent/dashboard of completion
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  
  // ⭐️ CORE SESSION STATE: Stores the active session data from the backend
  const [activeSession, setActiveSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isWebcamActive, setIsWebcamActive] = useState(false); // To track webcam processing state

  const [showSidebar, setShowSidebar] = useState(true);

  // Derive the sessionId and documentPath from the state
  const sessionId = activeSession?._id;
  const documentPath = activeSession?.document_path; 
  const sessionStartTime = useMemo(() => activeSession ? new Date(activeSession.start_time).getTime() : Date.now(), [activeSession]);

  // --------------------------------------------------------------------------
  // 1. Session Initialization (on Mount)
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!user || !documentId) {
      setError('User or document not defined.');
      setLoading(false);
      return;
    }

    const startSession = async () => {
      try {
        setLoading(true);
        // Call the new API to create a session record
        const response = await sessionsAPI.startSession({
          document_id: documentId,
          room_id: room?._id, // Pass room ID if it's a room session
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

    // Cleanup: Attempt to end session if component unmounts unexpectedly
    return () => {
      // NOTE: We don't call endSession here, as it may interfere with the 
      // dedicated endSession function call. Let's rely on the explicit button.
    };
  }, [user, documentId, room]);


  // --------------------------------------------------------------------------
  // 2. Session Termination Handler
  // --------------------------------------------------------------------------
  const handleEndSession = useCallback(async () => {
    if (!sessionId) return;
    
    // Confirm before ending
    if (!window.confirm('Are you sure you want to end your study session?')) return;

    try {
      // The endSession API should also trigger AI processing and summary generation
      const response = await sessionsAPI.endSession(sessionId);

      // Inform parent component (e.g., StudentDashboard)
      if (onSessionComplete) {
        onSessionComplete(response.session);
      }

      // Navigate away, e.g., to the analytics dashboard or session summary page
      navigate(`/student/analytics/session/${sessionId}`);

    } catch (err) {
      console.error('Error ending session:', err);
      alert('Failed to end session. Please try again.');
    }
  }, [sessionId, navigate, onSessionComplete]);
  

  // --------------------------------------------------------------------------
  // 3. Loading and Error States
  // --------------------------------------------------------------------------
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 text-white flex justify-center items-center">
        <p>Starting session and loading document...</p>
      </div>
    );
  }

  if (error || !documentPath || !sessionId) {
    return (
      <div className="min-h-screen bg-gray-900 text-red-400 flex justify-center items-center">
        <p>Error: {error || 'Invalid session data or document path.'}</p>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // 4. Render the Active Session
  // --------------------------------------------------------------------------
  return (
    <div className="min-h-screen bg-gray-900 flex flex-col">
      {/* Top bar */}
      <div className="flex justify-between items-center bg-gray-800 text-white p-3 shadow-md">
        <h2 className="text-lg font-semibold">
          {room ? `${room.title} - Guided Study` : 'Self Study Session'}
        </h2>
        <div className="flex items-center space-x-4">
          <button
            onClick={() => setShowSidebar(!showSidebar)}
            className="px-3 py-1 bg-gray-700 rounded hover:bg-gray-600 transition"
          >
            {showSidebar ? 'Hide Metrics' : 'Show Metrics'}
          </button>
          <button
            onClick={handleEndSession} // ⭐️ Use the new handler
            className="px-3 py-1 bg-red-600 rounded hover:bg-red-500 transition"
          >
            End Session
          </button>
        </div>
      </div>

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        
        {/* PDF Viewer */}
        <div
          className={`flex-1 transition-all duration-300 ${
            showSidebar ? 'w-3/4' : 'w-full'
          } overflow-auto`}
        >
          {/* ⭐️ Pass the real sessionId and documentPath */}
          <StudentPDFViewer 
            sessionId={sessionId} 
            documentPath={documentPath} 
          />
        </div>

        {/* Sidebar: webcam + metrics */}
        {showSidebar && (
          <div className="w-1/4 flex flex-col border-l border-gray-700 bg-gray-800 text-white overflow-y-auto">
            
            {/* Webcam Monitor */}
            <div className="p-2 border-b border-gray-700">
              {/* ⭐️ Pass the real sessionId and a setter for its processing state */}
              <WebcamMonitor 
                sessionId={sessionId} 
                className="w-full aspect-video" 
                onProcessingChange={setIsWebcamActive} // Assuming WebcamMonitor accepts this prop now
              />
            </div>

            {/* Metrics Panel */}
            <div className="flex-1 p-2">
              {/* ⭐️ Pass the real sessionId, start time, and webcam status */}
              <MetricsPanel 
                sessionId={sessionId}
                startTime={sessionStartTime}
                isWebcamActive={isWebcamActive}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default StudySession;