/**
 * FILE PATH: frontend/src/components/student/WebcamMonitor.js
 * * Enhanced webcam monitoring component with MediaPipe integration
 * Displays video feed with real-time overlay of detected landmarks
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Camera,
  CameraOff,
  Video,
  VideoOff,
  Maximize2,
  Minimize2,
  Settings,
  Eye,
  EyeOff,
  Download,
  AlertTriangle,
  CheckCircle,
  User,
  Loader
} from 'lucide-react';
import useMediaPipe from '../../hooks/useMediaPipe';
import { interactionsAPI } from '../../services/api'; // ⭐️ NEW IMPORT
import './WebcamMonitor.css';

/**
 * WebcamMonitor Component
 * * ⭐️ UPDATED PROPS: Accepts sessionId
 */
const WebcamMonitor = ({
  sessionId, // ⭐️ NEW PROP: The ID of the active study session
  showOverlay = true,
  showControls = true,
  autoStart = false,
  className = ''
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [overlayEnabled, setOverlayEnabled] = useState(showOverlay);
  const [showSettings, setShowSettings] = useState(false);
  const [overlayOptions, setOverlayOptions] = useState({
    showFaceBox: true,
    showFaceLandmarks: true,
    showPoseLandmarks: true,
    showObjects: true,
    showMetrics: true
  });

  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const animationFrameRef = useRef(null);
  
  // ⭐️ Ref to track the last time a metric was sent to the server (throttle)
  const lastSendTimeRef = useRef(0);
  const SEND_INTERVAL_MS = 3000; // Send metrics every 3 seconds

  // MediaPipe hook
  const {
    webcam,
    isProcessing,
    modelsLoaded,
    loadingProgress,
    error,
    faceData,
    faceMeshData,
    poseData,
    objectData,
    metrics,
    startProcessing,
    stopProcessing,
    takeAnnotatedSnapshot,
    getBlinkRate,
    getAttentionRate
  } = useMediaPipe({
    enableFaceDetection: true,
    enableFaceMesh: true,
    enablePoseEstimation: true,
    enableObjectDetection: true,
    processingInterval: 100, // Processing loop runs every 100ms
    autoStart
  });

  // ----------------------------------------------------------------------
  // 1. Send Metrics to Backend (Core New Logic)
  // ----------------------------------------------------------------------
  useEffect(() => {
    // Only proceed if we have an active session and processing is running
    if (!sessionId || !isProcessing || !metrics) return;

    const now = Date.now();
    
    // Throttle the sending to once every SEND_INTERVAL_MS
    if (now - lastSendTimeRef.current >= SEND_INTERVAL_MS) {
      
      const metricData = {
        // Map the comprehensive metrics object to the expected backend format
        engagementScore: metrics.engagementScore,
        postureScore: metrics.postureScore,
        faceDetected: metrics.faceDetected,
        lookingAtScreen: metrics.lookingAtScreen,
        hasPhone: metrics.hasPhone,
        blinkRate: getBlinkRate(), // Calculated rate
        attentionRate: getAttentionRate(), // Calculated rate
        neckAngle: metrics.neckAngle,
        backAngle: metrics.backAngle,
        // Include object/distraction data if present
        objects: objectData?.objects?.map(obj => ({
          class: obj.class,
          confidence: obj.confidence
        })).filter(obj => obj.confidence > 0.6) || [],
      };

      // Call the new API route: POST /api/interactions/:sessionId
      interactionsAPI.saveInteraction(sessionId, 'face_metric', metricData)
        .then(() => {
          lastSendTimeRef.current = now; // Update send time only on success
        })
        .catch(err => {
          console.error('Failed to send face metric to server:', err);
          // Note: We don't stop processing on a single error, but log it.
        });
    }

    // Since MediaPipe hook has a processing loop, we can rely on `metrics` change
    // or set up a dedicated timer if the hook doesn't guarantee frequent updates.
    // For now, let's rely on the `metrics` change from the hook's internal 100ms loop.
    
    // Cleanup is implicitly handled as the effect relies on `metrics` updates.
  }, [sessionId, isProcessing, metrics, getBlinkRate, getAttentionRate, objectData]);


  // ----------------------------------------------------------------------
  // 2. Overlay Drawing Logic (Unchanged)
  // ----------------------------------------------------------------------

  /**
   * Draw overlay on canvas
   */
  const drawOverlay = useCallback(() => {
    if (!overlayEnabled || !canvasRef.current || !webcam.videoRef.current) {
      return;
    }

    const canvas = canvasRef.current;
    const video = webcam.videoRef.current;
    const ctx = canvas.getContext('2d');

    // Match canvas size to video
    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw face detection boxes
    if (overlayOptions.showFaceBox && faceData?.faces) {
      ctx.strokeStyle = '#00ff00';
      ctx.lineWidth = 3;
      ctx.font = '16px Arial';
      ctx.fillStyle = '#00ff00';

      faceData.faces.forEach((face, index) => {
        const box = face.boundingBox;
        
        // Draw bounding box
        ctx.strokeRect(
          box.originX * canvas.width,
          box.originY * canvas.height,
          box.width * canvas.width,
          box.height * canvas.height
        );

        // Draw confidence
        ctx.fillText(
          `Face ${index + 1}: ${Math.round(face.confidence * 100)}%`,
          box.originX * canvas.width,
          box.originY * canvas.height - 5
        );
      });
    }

    // Draw facial landmarks
    if (overlayOptions.showFaceLandmarks && faceMeshData?.landmarks) {
      ctx.fillStyle = '#ff0000';
      
      faceMeshData.landmarks.forEach(landmark => {
        ctx.beginPath();
        ctx.arc(
          landmark.x * canvas.width,
          landmark.y * canvas.height,
          2,
          0,
          2 * Math.PI
        );
        ctx.fill();
      });

      // Draw eye status
      if (faceMeshData.isBlink) {
        ctx.fillStyle = '#ffff00';
        ctx.font = 'bold 20px Arial';
        ctx.fillText('BLINK', 10, 30);
      }

      // Draw gaze direction
      if (faceMeshData.isLookingAtScreen) {
        ctx.fillStyle = '#00ff00';
        ctx.font = 'bold 16px Arial';
        ctx.fillText('✓ Looking at Screen', 10, 60);
      } else {
        ctx.fillStyle = '#ff0000';
        ctx.font = 'bold 16px Arial';
        ctx.fillText('✗ Looking Away', 10, 60);
      }
    }

    // Draw pose landmarks
    if (overlayOptions.showPoseLandmarks && poseData?.landmarks) {
      ctx.fillStyle = '#0000ff';
      ctx.strokeStyle = '#0000ff';
      ctx.lineWidth = 2;

      // Draw landmarks
      poseData.landmarks.forEach(landmark => {
        if (landmark.visibility > 0.5) {
          ctx.beginPath();
          ctx.arc(
            landmark.x * canvas.width,
            landmark.y * canvas.height,
            4,
            0,
            2 * Math.PI
          );
          ctx.fill();
        }
      });

      // Draw connections (simplified - shoulders, neck, hips)
      const connections = [
        [11, 12], // shoulders
        [11, 23], // left shoulder to hip
        [12, 24], // right shoulder to hip
        [23, 24]  // hips
      ];

      connections.forEach(([start, end]) => {
        const startPoint = poseData.landmarks[start];
        const endPoint = poseData.landmarks[end];
        
        if (startPoint?.visibility > 0.5 && endPoint?.visibility > 0.5) {
          ctx.beginPath();
          ctx.moveTo(startPoint.x * canvas.width, startPoint.y * canvas.height);
          ctx.lineTo(endPoint.x * canvas.width, endPoint.y * canvas.height);
          ctx.stroke();
        }
      });

      // Draw posture score
      if (poseData.posture) {
        const score = poseData.posture.score;
        ctx.fillStyle = score > 80 ? '#00ff00' : score > 60 ? '#ffaa00' : '#ff0000';
        ctx.font = 'bold 16px Arial';
        ctx.fillText(`Posture: ${Math.round(score)}/100`, 10, 90);
      }
    }

    // Draw detected objects
    if (overlayOptions.showObjects && objectData?.objects) {
      ctx.strokeStyle = '#ffff00';
      ctx.lineWidth = 3;
      ctx.font = '16px Arial';

      objectData.objects.forEach(obj => {
        const [x, y, width, height] = obj.bbox;
        
        // Draw bounding box
        ctx.strokeRect(x, y, width, height);
        
        // Draw label
        ctx.fillStyle = '#ffff00';
        ctx.fillText(
          `${obj.class} (${Math.round(obj.confidence * 100)}%)`,
          x,
          y - 5
        );

        // Highlight phone in red
        if (obj.class === 'cell phone') {
          ctx.strokeStyle = '#ff0000';
          ctx.lineWidth = 5;
          ctx.strokeRect(x, y, width, height);
          
          // Warning text
          ctx.fillStyle = '#ff0000';
          ctx.font = 'bold 20px Arial';
          ctx.fillText('⚠ PHONE DETECTED', canvas.width / 2 - 100, 30);
        }
      });
    }

    // Draw metrics overlay
    if (overlayOptions.showMetrics && metrics) {
      const padding = 10;
      const lineHeight = 22;
      let yPos = canvas.height - padding;

      // Background
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(0, canvas.height - 140, 250, 140);

      // Text
      ctx.fillStyle = '#ffffff';
      ctx.font = '14px Arial';

      const metricsText = [
        `Engagement: ${Math.round(metrics.engagementScore || 0)}%`,
        `Attention: ${getAttentionRate()}%`,
        `Blink Rate: ${getBlinkRate()} bpm`,
        `Posture: ${Math.round(metrics.postureScore || 0)}/100`,
        `Distractions: ${metrics.hasPhone ? 'YES ⚠' : 'None ✓'}`,
        `Face Count: ${metrics.faceCount || 0}`
      ];

      metricsText.reverse().forEach(text => {
        ctx.fillText(text, padding, yPos);
        yPos -= lineHeight;
      });
    }

    // Continue animation loop
    animationFrameRef.current = requestAnimationFrame(drawOverlay);
  }, [
    overlayEnabled,
    overlayOptions,
    faceData,
    faceMeshData,
    poseData,
    objectData,
    metrics,
    webcam.videoRef,
    getBlinkRate,
    getAttentionRate
  ]);

  /**
   * Start overlay animation loop
   */
  useEffect(() => {
    if (overlayEnabled && isProcessing) {
      drawOverlay();
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [overlayEnabled, isProcessing, drawOverlay]);

  // ----------------------------------------------------------------------
  // 3. Remove Redundant Prop (onMetricsUpdate is no longer needed)
  // ----------------------------------------------------------------------
  // The original:
  /*
  useEffect(() => {
    if (metrics && onMetricsUpdate) {
      onMetricsUpdate(metrics);
    }
  }, [metrics, onMetricsUpdate]);
  */
  // is replaced by the new useEffect above that sends data to the server.


  // ----------------------------------------------------------------------
  // 4. Other Logic (Unchanged)
  // ----------------------------------------------------------------------
  
  /**
   * Toggle fullscreen
   */
  const toggleFullscreen = useCallback(async () => {
    if (!containerRef.current) return;

    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch (err) {
      console.error('Fullscreen error:', err);
    }
  }, []);

  /**
   * Handle fullscreen change
   */
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  /**
   * Download snapshot
   */
  const handleDownloadSnapshot = useCallback(() => {
    const snapshot = takeAnnotatedSnapshot();
    if (!snapshot) return;

    const link = document.createElement('a');
    link.href = snapshot.dataUrl;
    link.download = `snapshot_${Date.now()}.jpg`;
    link.click();
  }, [takeAnnotatedSnapshot]);

  /**
   * Toggle overlay option
   */
  const toggleOverlayOption = (option) => {
    setOverlayOptions(prev => ({
      ...prev,
      [option]: !prev[option]
    }));
  };

  // ----------------------------------------------------------------------
  // 5. Render Logic (Unchanged)
  // ----------------------------------------------------------------------
  return (
    <div 
      ref={containerRef}
      className={`webcam-monitor ${isFullscreen ? 'fullscreen' : ''} ${className}`}
    >
      {/* Video Container */}
      <div className="video-container">
        {/* Video Element */}
        <video
          ref={webcam.videoRef}
          autoPlay
          playsInline
          muted
          className="webcam-video"
        />

        {/* Canvas Overlay */}
        {overlayEnabled && (
          <canvas
            ref={canvasRef}
            className="webcam-overlay"
          />
        )}

        {/* Loading State */}
        {!modelsLoaded && (
          <div className="loading-overlay">
            <Loader className="spinner" />
            <p>Loading AI Models...</p>
            <div className="progress-bar">
              <div 
                className="progress-fill" 
                style={{ width: `${loadingProgress}%` }}
              />
            </div>
            <span>{loadingProgress}%</span>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="error-overlay">
            <AlertTriangle className="error-icon" />
            <p className="error-message">{error.message}</p>
            <button 
              className="btn btn-primary"
              onClick={() => webcam.startWebcam()}
            >
              Retry
            </button>
          </div>
        )}

        {/* Status Indicators */}
        <div className="status-indicators">
          {/* Face Detection */}
          {metrics?.faceDetected ? (
            <div className="indicator success">
              <User size={16} />
              <span>Face Detected</span>
            </div>
          ) : (
            <div className="indicator warning">
              <User size={16} />
              <span>No Face</span>
            </div>
          )}

          {/* Attention */}
          {metrics?.lookingAtScreen ? (
            <div className="indicator success">
              <Eye size={16} />
              <span>Focused</span>
            </div>
          ) : (
            <div className="indicator warning">
              <EyeOff size={16} />
              <span>Not Focused</span>
            </div>
          )}

          {/* Phone Detection */}
          {metrics?.hasPhone && (
            <div className="indicator danger">
              <AlertTriangle size={16} />
              <span>Phone Detected</span>
            </div>
          )}

          {/* Processing Status */}
          {isProcessing && (
            <div className="indicator processing">
              <div className="pulse-dot" />
              <span>Live</span>
            </div>
          )}
        </div>

        {/* Controls */}
        {showControls && (
          <div className="webcam-controls">
            {/* Start/Stop */}
            {!isProcessing ? (
              <button
                className="control-btn primary"
                onClick={startProcessing}
                title="Start Monitoring"
              >
                <Camera size={20} />
              </button>
            ) : (
              <button
                className="control-btn danger"
                onClick={stopProcessing}
                title="Stop Monitoring"
              >
                <CameraOff size={20} />
              </button>
            )}

            {/* Toggle Overlay */}
            <button
              className={`control-btn ${overlayEnabled ? 'active' : ''}`}
              onClick={() => setOverlayEnabled(!overlayEnabled)}
              title="Toggle Overlay"
            >
              {overlayEnabled ? <Video size={20} /> : <VideoOff size={20} />}
            </button>

            {/* Download Snapshot */}
            <button
              className="control-btn"
              onClick={handleDownloadSnapshot}
              disabled={!isProcessing}
              title="Take Snapshot"
            >
              <Download size={20} />
            </button>

            {/* Settings */}
            <button
              className={`control-btn ${showSettings ? 'active' : ''}`}
              onClick={() => setShowSettings(!showSettings)}
              title="Settings"
            >
              <Settings size={20} />
            </button>

            {/* Fullscreen */}
            <button
              className="control-btn"
              onClick={toggleFullscreen}
              title="Toggle Fullscreen"
            >
              {isFullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
            </button>
          </div>
        )}

        {/* Settings Panel */}
        {showSettings && (
          <div className="settings-panel">
            <h4>Overlay Options</h4>
            <div className="settings-list">
              <label>
                <input
                  type="checkbox"
                  checked={overlayOptions.showFaceBox}
                  onChange={() => toggleOverlayOption('showFaceBox')}
                />
                <span>Face Detection Box</span>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={overlayOptions.showFaceLandmarks}
                  onChange={() => toggleOverlayOption('showFaceLandmarks')}
                />
                <span>Facial Landmarks</span>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={overlayOptions.showPoseLandmarks}
                  onChange={() => toggleOverlayOption('showPoseLandmarks')}
                />
                <span>Pose Landmarks</span>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={overlayOptions.showObjects}
                  onChange={() => toggleOverlayOption('showObjects')}
                />
                <span>Object Detection</span>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={overlayOptions.showMetrics}
                  onChange={() => toggleOverlayOption('showMetrics')}
                />
                <span>Metrics Overlay</span>
              </label>
            </div>

            {/* Camera Selection */}
            {webcam.hasMultipleCameras && (
              <div className="camera-selection">
                <h4>Camera</h4>
                <select
                  value={webcam.selectedDeviceId || ''}
                  onChange={(e) => webcam.switchDevice(e.target.value)}
                >
                  {webcam.devices.map(device => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label || `Camera ${device.deviceId.slice(0, 5)}`}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Info Footer */}
      {isProcessing && (
        <div className="info-footer">
          <div className="info-item">
            <span className="info-label">Engagement:</span>
            <span className="info-value">{Math.round(metrics?.engagementScore || 0)}%</span>
          </div>
          <div className="info-item">
            <span className="info-label">Attention:</span>
            <span className="info-value">{getAttentionRate()}%</span>
          </div>
          <div className="info-item">
            <span className="info-label">Posture:</span>
            <span className="info-value">{Math.round(metrics?.postureScore || 0)}/100</span>
          </div>
          <div className="info-item">
            <span className="info-label">Blinks:</span>
            <span className="info-value">{getBlinkRate()} bpm</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default WebcamMonitor;