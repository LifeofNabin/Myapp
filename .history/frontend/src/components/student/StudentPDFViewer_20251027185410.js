// FILE PATH: frontend/src/components/student/StudentPDFViewer.js
import React, { useState, useEffect } from 'react';
import { X, ZoomIn, ZoomOut, ChevronLeft, ChevronRight, Maximize, Minimize } from 'lucide-react';
import { interactionsAPI } from '../../services/api';

const StudentPDFViewer = ({ session, onEndSession }) => {
  const [pdfUrl, setPdfUrl] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pageStartTime, setPageStartTime] = useState(Date.now());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadPDF();
  }, [session]);

  useEffect(() => {
    // Track page time when page changes
    return () => {
      logPageTime();
    };
  }, [currentPage]);

  const loadPDF = () => {
    try {
      // Get document path from multiple possible sources
      const documentPath = session.session?.document_path || 
                          session.room?.pdf_path || 
                          session.documentPath;
      
      if (!documentPath) {
        setError('No document path found');
        setLoading(false);
        return;
      }

      // Construct full URL
      const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
      const fullUrl = documentPath.startsWith('http') 
        ? documentPath 
        : `${baseUrl}${documentPath}`;
      
      console.log('📄 Loading PDF from:', fullUrl);
      setPdfUrl(fullUrl);
      setLoading(false);
    } catch (err) {
      console.error('❌ Error loading PDF:', err);
      setError('Failed to load PDF');
      setLoading(false);
    }
  };

  const logPageTime = async () => {
    if (!session?.sessionId) return;

    const timeSpent = Math.floor((Date.now() - pageStartTime) / 1000);
    
    if (timeSpent > 0) {
      try {
        await interactionsAPI.logInteraction({
          sessionId: session.sessionId,
          type: 'page_turn',
          data: {
            from: currentPage,
            to: currentPage + 1,
            time_spent: timeSpent,
            timestamp: new Date()
          }
        });
      } catch (error) {
        console.error('Error logging page time:', error);
      }
    }
  };

  const handlePageChange = async (newPage) => {
    // Log time spent on current page
    await logPageTime();
    
    setCurrentPage(newPage);
    setPageStartTime(Date.now());
  };

  const handleZoomIn = async () => {
    const newZoom = Math.min(zoom + 25, 200);
    setZoom(newZoom);
    
    try {
      await interactionsAPI.logInteraction({
        sessionId: session.sessionId,
        type: 'zoom',
        data: {
          level: newZoom,
          action: 'zoom_in',
          timestamp: new Date()
        }
      });
    } catch (error) {
      console.error('Error logging zoom:', error);
    }
  };

  const handleZoomOut = async () => {
    const newZoom = Math.max(zoom - 25, 50);
    setZoom(newZoom);
    
    try {
      await interactionsAPI.logInteraction({
        sessionId: session.sessionId,
        type: 'zoom',
        data: {
          level: newZoom,
          action: 'zoom_out',
          timestamp: new Date()
        }
      });
    } catch (error) {
      console.error('Error logging zoom:', error);
    }
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  const handleEndSession = async () => {
    // Log final page time before ending
    await logPageTime();
    onEndSession();
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center bg-gray-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-white mx-auto mb-4"></div>
          <p className="text-white">Loading document...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center bg-gray-900">
        <div className="text-center">
          <p className="text-red-400 text-lg mb-4">{error}</p>
          <button
            onClick={handleEndSession}
            className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-lg"
          >
            End Session
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-gray-900">
      {/* Header */}
      <div className="bg-gray-800 p-4 flex items-center justify-between border-b border-gray-700">
        <div className="flex-1">
          <h2 className="text-white text-xl font-semibold">
            {session.room?.title || session.routine?.title || 'Study Session'}
          </h2>
          {(session.room?.subject || session.subject) && (
            <p className="text-gray-400 text-sm">
              {session.room?.subject || session.subject}
            </p>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center space-x-3">
          {/* Zoom Controls */}
          <div className="flex items-center space-x-2 bg-gray-700 rounded-lg px-3 py-2">
            <button
              onClick={handleZoomOut}
              className="text-white hover:text-blue-400 transition-colors"
              title="Zoom Out"
            >
              <ZoomOut className="h-5 w-5" />
            </button>
            <span className="text-white text-sm font-medium w-12 text-center">
              {zoom}%
            </span>
            <button
              onClick={handleZoomIn}
              className="text-white hover:text-blue-400 transition-colors"
              title="Zoom In"
            >
              <ZoomIn className="h-5 w-5" />
            </button>
          </div>

          {/* Fullscreen Toggle */}
          <button
            onClick={toggleFullscreen}
            className="bg-gray-700 hover:bg-gray-600 text-white p-2 rounded-lg transition-colors"
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          >
            {isFullscreen ? (
              <Minimize className="h-5 w-5" />
            ) : (
              <Maximize className="h-5 w-5" />
            )}
          </button>

          {/* End Session Button */}
          <button
            onClick={handleEndSession}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
          >
            <X className="h-5 w-5" />
            <span>End Session</span>
          </button>
        </div>
      </div>

      {/* PDF Viewer */}
      <div className="flex-1 overflow-hidden relative">
        {pdfUrl ? (
          <iframe
            src={`${pdfUrl}#zoom=${zoom}&page=${currentPage}`}
            className="w-full h-full"
            title="Study Material"
            style={{
              border: 'none',
              backgroundColor: '#1f2937'
            }}
          />
        ) : (
          <div className="flex items-center justify-center h-full">
            <p className="text-white">No document available</p>
          </div>
        )}
      </div>

      {/* Footer - Page Navigation */}
      <div className="bg-gray-800 p-3 flex items-center justify-center space-x-4 border-t border-gray-700">
        <button
          onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage === 1}
          className="bg-gray-700 hover:bg-gray-600 text-white p-2 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="flex items-center space-x-2">
          <input
            type="number"
            value={currentPage}
            onChange={(e) => {
              const page = parseInt(e.target.value) || 1;
              handlePageChange(Math.max(1, page));
            }}
            className="bg-gray-700 text-white text-center w-16 px-2 py-1 rounded border border-gray-600 focus:border-blue-500 focus:outline-none"
            min="1"
          />
          <span className="text-gray-400 text-sm">Page</span>
        </div>

        <button
          onClick={() => handlePageChange(currentPage + 1)}
          className="bg-gray-700 hover:bg-gray-600 text-white p-2 rounded-lg transition-colors"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Session Info Overlay (Optional) */}
      <div className="absolute top-20 left-4 bg-black bg-opacity-70 text-white px-4 py-2 rounded-lg text-sm">
        <p>📚 Active Session</p>
        <p className="text-gray-300 text-xs">
          Started: {new Date(session.session?.start_time || Date.now()).toLocaleTimeString()}
        </p>
      </div>
    </div>
  );
};

export default StudentPDFViewer;