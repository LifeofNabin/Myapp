// /frontend/src/components/student/StudySession.js
import React, { useState } from 'react';
import StudentPDFViewer from './StudentPDFViewer';
import WebcamMonitor from './WebcamMonitor';

const StudySession = ({ session, onEndSession }) => {
  const [showSidebar, setShowSidebar] = useState(true); // toggle metrics & webcam

  return (
    <div className="min-h-screen bg-gray-900 flex flex-col">
      {/* Top bar */}
      <div className="flex justify-between items-center bg-gray-800 text-white p-3">
        <h2 className="text-lg font-semibold">
          {session.type === 'room' ? session.room.title : 'Self Study'}
        </h2>
        <div className="flex items-center space-x-4">
          <button
            onClick={() => setShowSidebar(!showSidebar)}
            className="px-3 py-1 bg-gray-700 rounded hover:bg-gray-600 transition"
          >
            {showSidebar ? 'Hide Sidebar' : 'Show Sidebar'}
          </button>
          <button
            onClick={onEndSession}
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
          <StudentPDFViewer session={session} />
        </div>

        {/* Sidebar: webcam + metrics */}
        {showSidebar && (
          <div className="w-1/4 flex flex-col border-l border-gray-700 bg-gray-800 text-white overflow-auto">
            <div className="flex-1 border-b border-gray-700">
              <h3 className="text-center font-semibold p-2">Webcam</h3>
              <WebcamMonitor session={session} />
            </div>

            <div className="flex-1 p-2">
              <h3 className="text-center font-semibold mb-2">Metrics</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Engagement:</span>
                  <span>{session.metrics?.engagement || 0}%</span>
                </div>
                <div className="flex justify-between">
                  <span>Time Spent:</span>
                  <span>{session.metrics?.timeSpent || 0} min</span>
                </div>
                <div className="flex justify-between">
                  <span>Pages Read:</span>
                  <span>{session.metrics?.pagesRead || 0}</span>
                </div>
                <div className="flex justify-between">
                  <span>Highlights Made:</span>
                  <span>{session.metrics?.highlights || 0}</span>
                </div>
                {/* Add more metrics here */}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default StudySession;
