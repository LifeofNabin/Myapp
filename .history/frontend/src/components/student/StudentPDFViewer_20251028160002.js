// /Users/nabin/Desktop/Myapp/frontend/src/components/student/StudentPDFViewer.js
// ✅ FINAL VERSION: Corrected the loadPDF function to build the proper URL for self-study materials.

import React, { useState, useEffect, useRef, useCallback } from 'react';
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
  AlertCircle,
  Trash2,
  CheckCircle
} from 'lucide-react';
import 'react-pdf/dist/esm/Page/AnnotationLayer.css';
import 'react-pdf/dist/esm/Page/TextLayer.css';

import { sessionsAPI, interactionsAPI } from '../../services/api';

pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;

const StudentPDFViewer = ({ session, onEndSession }) => {
  const [numPages, setNumPages] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.2);
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfError, setPdfError] = useState('');
  const [highlights, setHighlights] = useState([]);
  const [selectedText, setSelectedText] = useState('');
  const [loadingHighlights, setLoadingHighlights] = useState(true);
  const pageRefs = useRef({});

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
  const viewerRef = useRef(null);

  const loadHighlights = useCallback(async () => {
    if (!session?.sessionId) return;
    try {
      setLoadingHighlights(true);
      console.log('🔍 Loading highlights for session:', session.sessionId);
      const resp = await interactionsAPI.getInteractionsBySession(session.sessionId);
      let interactions = [];
      if (Array.isArray(resp)) interactions = resp;
      else if (Array.isArray(resp?.data)) interactions = resp.data;
      else if (Array.isArray(resp?.response?.data)) interactions = resp.response.data;

      console.log('📥 Received interactions (normalized):', interactions.length);
      const highlightInteractions = interactions.filter(i => i.type === 'highlight');
      const loadedHighlights = highlightInteractions.map(interaction => ({
        id: interaction._id,
        text: interaction.data?.text || '',
        page: interaction.data?.page || 1,
        timestamp: interaction.timestamp || new Date(),
        color: interaction.data?.color || '#FFEB3B',
        rects: interaction.data?.rects || []
      }));
      setHighlights(loadedHighlights);
      console.log(`✅ Loaded ${loadedHighlights.length} highlights`);
    } catch (error) {
      console.error('❌ Error loading highlights:', error);
    } finally {
      setLoadingHighlights(false);
    }
  }, [session?.sessionId]);

  const sendInteraction = useCallback(async (type, data = {}) => {
    if (!session?.sessionId) return null;
    try {
      return await interactionsAPI.saveInteraction(session.sessionId, type, { ...data, page: data.page || pageNumber, scale });
    } catch (error) {
      console.error(`❌ Error saving ${type} interaction:`, error);
      return null;
    }
  }, [session?.sessionId, pageNumber, scale]);

  useEffect(() => {
    if (session) loadPDF();
    if (session?.sessionId) loadHighlights();

    timerRef.current = setInterval(() => setDuration(prev => prev + 1), 1000);

    if (session?.type === 'room' && session?.sessionId) {
      socketRef.current = io(process.env.REACT_APP_SOCKET_URL || 'http://localhost:5001', { auth: { token: localStorage.getItem('token') } });
      socketRef.current.emit('joinSession', { sessionId: session.sessionId, roomId: session.room?._id });
    }

    return () => {
      if (socketRef.current) socketRef.current.disconnect();
      if (timerRef.current) clearInterval(timerRef.current);
      if (session?.sessionId && !showSummary) handleEndSession(false);
    };
  }, [session?.sessionId, session?.type]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!numPages) return;
    const timeOnPage = Math.floor((new Date() - pageStartTimeRef.current) / 1000);
    sendInteraction('page_change', { prevPage: pageNumber, duration: timeOnPage });
    pageStartTimeRef.current = new Date();
  }, [pageNumber, numPages, sendInteraction]);


  // =======================================================================
  // ✅ THIS IS THE CORRECTED FUNCTION
  // =======================================================================
  const loadPDF = () => {
    console.log('📄 Loading PDF for session:', session);
  
    // The dashboard provides the correct, relative path in session.documentPath for ALL session types.
    const documentPath = session?.documentPath;
  
    if (!documentPath) {
      setPdfError('No study material path was provided for this session.');
      return;
    }
  
    // The documentPath is a relative URL like '/uploads/pdfs/your-file.pdf'.
    // We need to combine it with the server's base URL.
    // REACT_APP_API_URL is 'http://localhost:5001/api', so we remove '/api' to get the base.
    const serverBaseUrl = (process.env.REACT_APP_API_URL || '').replace('/api', '');
  
    // Construct the final, valid URL to the PDF file.
    const fullPdfUrl = `${serverBaseUrl}${documentPath}`;
    
    console.log('Constructed PDF URL:', fullPdfUrl); // Log the URL to be sure
  
    const token = localStorage.getItem('token');
    setPdfUrl({
      url: fullPdfUrl,
      httpHeaders: { 'Authorization': `Bearer ${token}` }
    });
    setPdfError(''); // Clear any previous errors
  };

  const onDocumentLoadSuccess = ({ numPages }) => {
    setNumPages(numPages);
    setPdfError('');
    console.log('✅ PDF loaded successfully:', numPages, 'pages');
  };

  const handleTextSelection = async () => {
    try {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0 || selection.toString().trim().length === 0) return;
      const text = selection.toString().trim();
      const range = selection.getRangeAt(0);
      const rects = Array.from(range.getClientRects());
      const pageElement = viewerRef.current?.querySelector(`.react-pdf__Page[data-page-number="${pageNumber}"]`);

      if (!pageElement) {
        console.warn('Could not find page element to calculate highlight position.');
        return;
      }

      const pageRect = pageElement.getBoundingClientRect();
      const highlightRects = rects.map(rect => ({
        left: ((rect.left - pageRect.left) / pageRect.width) * 100,
        top: ((rect.top - pageRect.top) / pageRect.height) * 100,
        width: (rect.width / pageRect.width) * 100,
        height: (rect.height / pageRect.height) * 100
      }));

      const savedInteraction = await sendInteraction('highlight', { text, rects: highlightRects, color: '#FFEB3B', page: pageNumber });

      if (savedInteraction?.data?._id) {
        const newHighlight = {
          id: savedInteraction.data._id,
          text,
          page: pageNumber,
          timestamp: savedInteraction.data.timestamp || new Date(),
          color: '#FFEB3B',
          rects: highlightRects
        };
        setHighlights(prev => [...prev, newHighlight]);
        console.log('✅ Highlight saved with position:', newHighlight);
      }
      selection.removeAllRanges();
    } catch (error) {
      console.error('❌ Error handling text selection:', error);
    }
  };

  const deleteHighlight = async (highlightId) => {
    try {
      await interactionsAPI.deleteInteraction(highlightId);
      setHighlights(prev => prev.filter(h => h.id !== highlightId));
      console.log('✅ Highlight deleted:', highlightId);
    } catch (error) {
      console.error('❌ Error deleting highlight:', error);
      alert('Failed to delete highlight.');
    }
  };

  const changePage = (offset) => setPageNumber(prev => Math.max(1, Math.min(prev + offset, numPages || prev)));
  const changeZoom = (delta) => setScale(prev => Math.max(0.5, Math.min(prev + delta, 2.5)));

  const handleEndSession = async (shouldShowSummary = true) => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (socketRef.current) socketRef.current.disconnect();
    
    try {
      if (session?.sessionId) {
        await sessionsAPI.endSession(session.sessionId);
        console.log('✅ Backend session ended successfully.');
        if (shouldShowSummary) {
          const insightsResponse = await interactionsAPI.generateInsights(session.sessionId);
          setAiInsights(insightsResponse.data?.insights || '');
        }
      }
    } catch (error) {
      console.error('❌ Error ending session or fetching insights:', error);
    }

    if (shouldShowSummary) {
      setShowSummary(true);
    } else {
      onEndSession();
    }
  };

  const downloadHighlights = () => {
    const content = highlights.map(h => `[Page ${h.page}] ${h.text}`).join('\n\n');
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `highlights-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };
  
  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600).toString().padStart(2, '0');
    const mins = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
    const secs = (seconds % 60).toString().padStart(2, '0');
    return `${hrs}:${mins}:${secs}`;
  };

  if (pdfError) {
    return (
      <div className="h-screen bg-gray-900 flex items-center justify-center"><div className="bg-white rounded-xl shadow-2xl p-8 max-w-md text-center"><AlertCircle className="h-16 w-16 text-red-500 mx-auto mb-4" /><h2 className="text-2xl font-bold text-gray-800 mb-4">No Study Materials</h2><p className="text-gray-600 mb-6">{pdfError}</p><button onClick={onEndSession} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg transition-colors">Back to Dashboard</button></div></div>
    );
  }

  if (showSummary) {
      return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8"><div className="max-w-4xl mx-auto"><div className="bg-white rounded-xl shadow-lg p-8"><div className="flex items-center justify-between mb-8"><h2 className="text-3xl font-bold text-gray-800">Session Summary</h2><button onClick={onEndSession} className="p-2 hover:bg-gray-100 rounded-full"><X className="h-6 w-6 text-gray-600" /></button></div><div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8"><div className="bg-blue-50 rounded-xl p-4"><p className="text-sm text-blue-700">Duration</p><p className="text-2xl font-bold text-blue-900">{formatTime(duration)}</p></div><div className="bg-green-50 rounded-xl p-4"><p className="text-sm text-green-700">Highlights</p><p className="text-2xl font-bold text-green-900">{highlights.length}</p></div><div className="bg-purple-50 rounded-xl p-4"><p className="text-sm text-purple-700">Pages Viewed</p><p className="text-2xl font-bold text-purple-900">{Object.keys(sessionData.pageVisits).length}</p></div></div>{aiInsights && (<div className="bg-indigo-50 rounded-xl p-6 mb-8"><h3 className="text-xl font-semibold text-gray-800 mb-4">AI Insights</h3><p className="text-gray-700 whitespace-pre-line">{aiInsights}</p></div>)}{highlights.length > 0 && (<div className="bg-gray-50 rounded-xl p-6 mb-8"><h3 className="text-xl font-semibold text-gray-800 mb-4">Your Highlights</h3><div className="space-y-3 max-h-60 overflow-y-auto">{highlights.map(h => (<div key={h.id} className="p-3 bg-white rounded shadow-sm"><p>{h.text}</p><span className="text-xs text-gray-500">Page {h.page}</span></div>))}</div></div>)}<div className="flex space-x-4"><button onClick={downloadHighlights} className="flex-1 bg-blue-600 text-white py-3 rounded-lg">Download Highlights</button><button onClick={onEndSession} className="flex-1 bg-gray-600 text-white py-3 rounded-lg">Close</button></div></div></div></div>
      );
  }

  return (
    <div className="h-screen bg-gray-900 flex flex-col">
      <div className="bg-gray-800 text-white p-2 flex items-center justify-between shadow-md">
        <div className="flex items-center space-x-4">
            <h3 className="text-lg font-semibold ml-4">{session?.type === 'room' ? session.room?.title : session?.subject}</h3>
            <span className="text-sm text-gray-400">{formatTime(duration)}</span>
        </div>
        <div className="flex-grow flex items-center justify-center space-x-4">
            <button onClick={() => changePage(-1)} disabled={pageNumber <= 1} className="p-2 rounded-full hover:bg-gray-700 disabled:opacity-50"><ChevronLeft /></button>
            <span>Page {pageNumber} of {numPages}</span>
            <button onClick={() => changePage(1)} disabled={pageNumber >= numPages} className="p-2 rounded-full hover:bg-gray-700 disabled:opacity-50"><ChevronRight /></button>
        </div>
        <div className="flex items-center space-x-4 mr-4">
            <button onClick={() => changeZoom(-0.1)} disabled={scale <= 0.5} className="p-2 rounded-full hover:bg-gray-700 disabled:opacity-50"><ZoomOut /></button>
            <span>{Math.round(scale * 100)}%</span>
            <button onClick={() => changeZoom(0.1)} disabled={scale >= 2.5} className="p-2 rounded-full hover:bg-gray-700 disabled:opacity-50"><ZoomIn /></button>
            <button onClick={() => handleEndSession(true)} className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md">End Session</button>
        </div>
      </div>
      <div className="flex-1 overflow-auto bg-gray-700" ref={viewerRef} onMouseUp={handleTextSelection}>
        <div className="max-w-4xl mx-auto my-8">
            <Document file={pdfUrl} onLoadSuccess={onDocumentLoadSuccess} onLoadError={console.error} loading={<p className="text-white text-center">Loading PDF...</p>}>
                <Page pageNumber={pageNumber} scale={scale} renderTextLayer={true}>
                    <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
                        {highlights.filter(h => h.page === pageNumber).map(h => (
                            h.rects.map((rect, idx) => (
                                <div key={idx}
                                     onClick={() => deleteHighlight(h.id)}
                                     className="absolute bg-yellow-400 opacity-40 pointer-events-auto cursor-pointer hover:opacity-60"
                                     style={{ left: `${rect.left}%`, top: `${rect.top}%`, width: `${rect.width}%`, height: `${rect.height}%`}}
                                />
                            ))
                        ))}
                    </div>
                </Page>
            </Document>
        </div>
      </div>
    </div>
  );
};

export default StudentPDFViewer;