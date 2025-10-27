import React, { useState, useEffect, useRef } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import axios from 'axios';
import io from 'socket.io-client';
import {
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  Download,
  Highlighter,
  FileText,
  Clock,
  X,
  Save,
  Share2,
  AlertCircle
} from 'lucide-react';
import 'react-pdf/dist/esm/Page/AnnotationLayer.css';
import 'react-pdf/dist/esm/Page/TextLayer.css';

pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;

const StudentPDFViewer = ({ session, onEndSession }) => {
  const [numPages, setNumPages] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.2);
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfError, setPdfError] = useState('');
  const [highlights, setHighlights] = useState([]);
  const [selectedText, setSelectedText] = useState('');
  const [sessionData, setSessionData] = useState({
    startTime: new Date(),
    highlights: [],
    pageVisits: {},
    totalTimeOnPage: {}
  });
  const [showSummary, setShowSummary] = useState(false);
  const [aiInsights, setAiInsights] = useState('');
  const [duration, setDuration] = useState(0);

  const socketRef = useRef(null);
  const pageStartTimeRef = useRef(new Date());
  const timerRef = useRef(null);

  useEffect(() => {
    // Initialize socket connection
    socketRef.current = io(process.env.REACT_APP_SOCKET_URL || 'http://localhost:5001', {
      auth: { token: localStorage.getItem('token') }
    });

    // Load PDF
    loadPDF();

    // Start duration timer
    timerRef.current = setInterval(() => {
      setDuration(prev => prev + 1);
    }, 1000);

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!numPages) return;
    
    // Track page visit time
    const timeOnPage = Math.floor((new Date() - pageStartTimeRef.current) / 1000);
    
    setSessionData(prev => ({
      ...prev,
      pageVisits: {
        ...prev.pageVisits,
        [pageNumber]: (prev.pageVisits[pageNumber] || 0) + 1
      },
      totalTimeOnPage: {
        ...prev.totalTimeOnPage,
        [pageNumber]: (prev.totalTimeOnPage[pageNumber] || 0) + timeOnPage
      }
    }));

    pageStartTimeRef.current = new Date();

    // Emit page change event
    if (socketRef.current && session.type === 'room') {
      socketRef.current.emit('pageChange', {
        roomId: session.room._id,
        page: pageNumber
      });
    }
  }, [pageNumber, numPages]);

  const loadPDF = () => {
    console.log('📄 Loading PDF for session:', session);
    
    try {
      if (session.type === 'room') {
        // ✅ FIX: Check if room has PDF uploaded
        if (!session.room) {
          setPdfError('Room data not available');
          return;
        }

        if (!session.room.pdf_path && !session.room.has_pdf) {
          setPdfError('No study materials available. Please ask your teacher to upload materials.');
          return;
        }

        // ✅ FIX: Include authorization token in PDF request
        const roomId = session.room._id;
        const token = localStorage.getItem('token');
        
        // Set PDF URL with authorization header
        setPdfUrl({
          url: `${process.env.REACT_APP_API_URL}/rooms/${roomId}/pdf`,
          httpHeaders: {
            'Authorization': `Bearer ${token}`
          }
        });
        console.log('✅ PDF URL set with auth token');
        
      } else if (session.type === 'self-study') {
        // ✅ FIX: Check if routine has PDFs
        if (!session.routine || !session.routine.pdfs || session.routine.pdfs.length === 0) {
          setPdfError('No study materials available for this routine.');
          return;
        }
        
        // Load self-study PDFs
        const firstPdf = session.routine.pdfs[0];
        const token = localStorage.getItem('token');
        
        setPdfUrl({
          url: `${process.env.REACT_APP_API_URL}/uploads/pdfs/personal/${firstPdf.filename}`,
          httpHeaders: {
            'Authorization': `Bearer ${token}`
          }
        });
        console.log('✅ Self-study PDF URL set with auth token');
      } else {
        setPdfError('Invalid session type');
      }
    } catch (error) {
      console.error('❌ Error loading PDF:', error);
      setPdfError('Failed to load study materials');
    }
  };

  const onDocumentLoadSuccess = ({ numPages }) => {
    setNumPages(numPages);
    setPdfError('');
    console.log('✅ PDF loaded successfully:', numPages, 'pages');
  };

  const handleTextSelection = () => {
    const selection = window.getSelection();
    const text = selection.toString().trim();
    
    if (text) {
      setSelectedText(text);
      const newHighlight = {
        text,
        page: pageNumber,
        timestamp: new Date(),
        color: '#FFEB3B'
      };
      
      setHighlights(prev => [...prev, newHighlight]);
      setSessionData(prev => ({
        ...prev,
        highlights: [...prev.highlights, newHighlight]
      }));

      // Emit highlight event
      if (socketRef.current && session.type === 'room') {
        socketRef.current.emit('highlight', {
          roomId: session.room._id,
          highlight: newHighlight
        });
      }

      // Clear selection
      setTimeout(() => selection.removeAllRanges(), 100);
    }
  };

  const changePage = (offset) => {
    setPageNumber(prevPageNumber => {
      const newPage = prevPageNumber + offset;
      return Math.max(1, Math.min(newPage, numPages));
    });
  };

  const changeZoom = (delta) => {
    setScale(prevScale => Math.max(0.5, Math.min(prevScale + delta, 2.5)));
  };

  const handleEndSession = async () => {
    try {
      const token = localStorage.getItem('token');
      const sessionEndData = {
        ...sessionData,
        endTime: new Date(),
        duration: duration,
        type: session.type,
        roomId: session.type === 'room' ? session.room._id : null,
        routineId: session.type === 'self-study' ? session.routine._id : null,
        subjectName: session.type === 'self-study' ? session.subject : null
      };

      // Save session data
      const response = await axios.post(
        `${process.env.REACT_APP_API_URL}/interactions/session`,
        sessionEndData,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      // Try to get AI insights (optional - don't fail if not available)
      try {
        const insightsResponse = await axios.post(
          `${process.env.REACT_APP_API_URL}/ai/generate-insights`,
          { sessionId: response.data._id },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setAiInsights(insightsResponse.data.insights);
      } catch (aiError) {
        console.log('AI insights not available:', aiError);
        setAiInsights('');
      }

      setShowSummary(true);
    } catch (error) {
      console.error('Error ending session:', error);
      // Still show summary even if save failed
      setShowSummary(true);
    }
  };

  const downloadHighlights = () => {
    const content = highlights.map((h, i) => 
      `${i + 1}. [Page ${h.page}] ${h.text}`
    ).join('\n\n');

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `highlights-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const shareReport = async () => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${process.env.REACT_APP_API_URL}/interactions/share-report`,
        {
          sessionData,
          aiInsights,
          highlights,
          teacherEmail: session.type === 'room' ? session.room.teacher_id?.email : null
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      alert('Report shared successfully!');
    } catch (error) {
      alert('Failed to share report');
    }
  };

  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // ✅ Show error state if PDF can't be loaded
  if (pdfError) {
    return (
      <div className="h-screen bg-gray-900 flex items-center justify-center">
        <div className="bg-white rounded-xl shadow-2xl p-8 max-w-md text-center">
          <AlertCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-800 mb-4">No Study Materials</h2>
          <p className="text-gray-600 mb-6">{pdfError}</p>
          <button
            onClick={onEndSession}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg transition-colors"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (showSummary) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-xl shadow-lg p-8">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-3xl font-bold text-gray-800">Session Summary</h2>
              <button
                onClick={onEndSession}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <X className="h-6 w-6 text-gray-600" />
              </button>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-blue-700">Duration</p>
                    <p className="text-2xl font-bold text-blue-900">{formatTime(duration)}</p>
                  </div>
                  <Clock className="h-10 w-10 text-blue-600 opacity-80" />
                </div>
              </div>

              <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-green-700">Highlights</p>
                    <p className="text-2xl font-bold text-green-900">{highlights.length}</p>
                  </div>
                  <Highlighter className="h-10 w-10 text-green-600 opacity-80" />
                </div>
              </div>

              <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-purple-700">Pages Viewed</p>
                    <p className="text-2xl font-bold text-purple-900">{Object.keys(sessionData.pageVisits).length}</p>
                  </div>
                  <FileText className="h-10 w-10 text-purple-600 opacity-80" />
                </div>
              </div>
            </div>

            {/* AI Insights */}
            {aiInsights && (
              <div className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-xl p-6 mb-8">
                <h3 className="text-xl font-semibold text-gray-800 mb-4 flex items-center">
                  <span className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-3 py-1 rounded-lg text-sm mr-3">
                    AI
                  </span>
                  Study Insights
                </h3>
                <p className="text-gray-700 leading-relaxed whitespace-pre-line">{aiInsights}</p>
              </div>
            )}

            {/* Highlights */}
            {highlights.length > 0 && (
              <div className="bg-gray-50 rounded-xl p-6 mb-8">
                <h3 className="text-xl font-semibold text-gray-800 mb-4">Your Highlights</h3>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {highlights.map((highlight, index) => (
                    <div key={index} className="bg-white rounded-lg p-4 border-l-4 border-yellow-400">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="text-gray-800">{highlight.text}</p>
                          <p className="text-sm text-gray-500 mt-2">
                            Page {highlight.page} • {new Date(highlight.timestamp).toLocaleTimeString()}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex space-x-4">
              {highlights.length > 0 && (
                <button
                  onClick={downloadHighlights}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg flex items-center justify-center transition-colors"
                >
                  <Download className="h-5 w-5 mr-2" />
                  Download Highlights
                </button>
              )}
              {session.type === 'room' && (
                <button
                  onClick={shareReport}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg flex items-center justify-center transition-colors"
                >
                  <Share2 className="h-5 w-5 mr-2" />
                  Share with Teacher
                </button>
              )}
              <button
                onClick={onEndSession}
                className="flex-1 bg-gray-600 hover:bg-gray-700 text-white py-3 rounded-lg transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-gray-900 flex flex-col">
      {/* Top Toolbar */}
      <div className="bg-gray-800 text-white p-4 flex items-center justify-between shadow-lg">
        <div className="flex items-center space-x-4">
          <h3 className="text-lg font-semibold">
            {session.type === 'room' ? session.room?.title : session.subject}
          </h3>
          <div className="flex items-center space-x-2 text-sm text-gray-300">
            <Clock className="h-4 w-4" />
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <span className="text-sm text-gray-300">
            {highlights.length} highlights
          </span>
          <button
            onClick={handleEndSession}
            className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-lg flex items-center transition-colors"
          >
            <Save className="h-4 w-4 mr-2" />
            End Session
          </button>
        </div>
      </div>

      {/* PDF Viewer */}
      <div className="flex-1 overflow-auto bg-gray-800 p-8">
        <div className="max-w-5xl mx-auto">
          {pdfUrl ? (
            <div 
              className="bg-white shadow-2xl"
              onMouseUp={handleTextSelection}
            >
              <Document
                file={pdfUrl}
                onLoadSuccess={onDocumentLoadSuccess}
                onLoadError={(error) => {
                  console.error('PDF load error:', error);
                  setPdfError('Failed to load PDF. The file may be corrupted or unavailable.');
                }}
                loading={
                  <div className="flex items-center justify-center h-screen">
                    <div className="text-center">
                      <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto mb-4"></div>
                      <p className="text-white">Loading PDF...</p>
                    </div>
                  </div>
                }
              >
                <Page 
                  pageNumber={pageNumber} 
                  scale={scale}
                  renderTextLayer={true}
                  renderAnnotationLayer={true}
                />
              </Document>
            </div>
          ) : (
            <div className="flex items-center justify-center h-screen">
              <div className="text-center text-white">
                <FileText className="h-16 w-16 mx-auto mb-4" />
                <p>Loading study materials...</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="bg-gray-800 text-white p-4 flex items-center justify-between shadow-lg">
        {/* Zoom Controls */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => changeZoom(-0.1)}
            disabled={scale <= 0.5}
            className="p-2 bg-gray-700 hover:bg-gray-600 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <ZoomOut className="h-5 w-5" />
          </button>
          <span className="text-sm font-medium px-3">{Math.round(scale * 100)}%</span>
          <button
            onClick={() => changeZoom(0.1)}
            disabled={scale >= 2.5}
            className="p-2 bg-gray-700 hover:bg-gray-600 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <ZoomIn className="h-5 w-5" />
          </button>
        </div>

        {/* Page Navigation */}
        <div className="flex items-center space-x-4">
          <button
            onClick={() => changePage(-1)}
            disabled={pageNumber <= 1}
            className="p-2 bg-gray-700 hover:bg-gray-600 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          
          <div className="flex items-center space-x-2">
            <input
              type="number"
              value={pageNumber}
              onChange={(e) => {
                const page = parseInt(e.target.value);
                if (page >= 1 && page <= numPages) {
                  setPageNumber(page);
                }
              }}
              className="w-16 px-2 py-1 bg-gray-700 text-white text-center rounded border border-gray-600 focus:border-blue-500 focus:outline-none"
              min={1}
              max={numPages || 1}
            />
            <span className="text-gray-300">/ {numPages || '...'}</span>
          </div>

          <button
            onClick={() => changePage(1)}
            disabled={pageNumber >= numPages}
            className="p-2 bg-gray-700 hover:bg-gray-600 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Highlight Info */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 text-sm text-gray-300">
            <Highlighter className="h-5 w-5 text-yellow-400" />
            <span>Select text to highlight</span>
          </div>
          <button
            onClick={downloadHighlights}
            disabled={highlights.length === 0}
            className="p-2 bg-gray-700 hover:bg-gray-600 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            title="Download Highlights"
          >
            <Download className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Recent Highlights Sidebar */}
      {highlights.length > 0 && (
        <div className="fixed right-4 bottom-24 bg-gray-800 text-white rounded-lg shadow-xl p-4 max-w-xs">
          <h4 className="text-sm font-semibold mb-2 flex items-center">
            <Highlighter className="h-4 w-4 mr-2 text-yellow-400" />
            Recent Highlights
          </h4>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {highlights.slice(-3).reverse().map((highlight, index) => (
              <div key={index} className="text-xs bg-gray-700 rounded p-2">
                <p className="line-clamp-2">{highlight.text}</p>
                <p className="text-gray-400 mt-1">Page {highlight.page}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentPDFViewer;