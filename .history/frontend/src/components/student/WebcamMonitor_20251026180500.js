// frontend/src/components/student/WebcamMonitor.js

import React, { useRef, useEffect, useState } from 'react';
import { Camera, CameraOff, Minimize2, Maximize2 } from 'lucide-react';

const WebcamMonitor = ({ onMetric, minimized = false, onToggleSize }) => {
  const videoRef = useRef(null);
  const [stream, setStream] = useState(null);
  const [isActive, setIsActive] = useState(false);
  const [metrics, setMetrics] = useState({
    presence: true,
    posture: 'unknown',
    blink_rate: 0,
    attention_score: 50
  });
  const [error, setError] = useState('');

  useEffect(() => {
    startWebcam();
    return () => stopWebcam();
  }, []);

  useEffect(() => {
    if (isActive) {
      const interval = setInterval(() => {
        captureMetrics();
      }, 5000); // Send metrics every 5 seconds

      return () => clearInterval(interval);
    }
  }, [isActive]);

  const startWebcam = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: false
      });

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }

      setStream(mediaStream);
      setIsActive(true);
      setError('');
    } catch (err) {
      console.error('Webcam error:', err);
      setError('Camera access denied');
    }
  };

  const stopWebcam = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    setIsActive(false);
  };

  const captureMetrics = () => {
    // Simulate metrics (in production, use MediaPipe/TensorFlow.js)
    const newMetrics = {
      presence: Math.random() > 0.1, // 90% present
      posture: ['upright', 'slouching', 'leaning'][Math.floor(Math.random() * 3)],
      blink_rate: Math.floor(Math.random() * 30) + 10,
      attention_score: Math.floor(Math.random() * 40) + 60,
      objects_detected: [],
      noise_level: 'low'
    };

    setMetrics(newMetrics);
    
    if (onMetric) {
      onMetric(newMetrics);
    }
  };

  const getPostureColor = (posture) => {
    switch (posture) {
      case 'upright': return 'text-green-600';
      case 'slouching': return 'text-red-600';
      case 'leaning': return 'text-yellow-600';
      default: return 'text-gray-600';
    }
  };

  if (error) {
    return (
      <div className={`bg-red-50 border border-red-200 rounded-lg p-4 ${minimized ? 'w-16 h-16' : 'w-64'}`}>
        <div className="flex items-center gap-2 text-red-700">
          <CameraOff className="w-5 h-5" />
          <span className="text-sm">{minimized ? '' : error}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`bg-gray-900 rounded-lg overflow-hidden shadow-lg transition-all duration-300 ${
        minimized ? 'w-16 h-16' : 'w-64'
      }`}
    >
      <div className="relative">
        <video
          ref={videoRef}
          autoPlay
          muted
          className="w-full h-full object-cover"
        />

        {!minimized && (
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-3">
            <div className="space-y-1 text-xs text-white">
              <div className="flex justify-between">
                <span>Presence:</span>
                <span className={metrics.presence ? 'text-green-400' : 'text-red-400'}>
                  {metrics.presence ? '✓ Present' : '✗ Away'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Posture:</span>
                <span className={getPostureColor(metrics.posture)}>
                  {metrics.posture}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Attention:</span>
                <span className="text-blue-400">{metrics.attention_score}/100</span>
              </div>
            </div>
          </div>
        )}

        <button
          onClick={onToggleSize}
          className="absolute top-2 right-2 p-1.5 bg-black/50 hover:bg-black/70 rounded-lg text-white transition"
        >
          {minimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
        </button>

        {isActive && (
          <div className="absolute top-2 left-2 flex items-center gap-1.5 px-2 py-1 bg-red-600 rounded-full text-white text-xs">
            <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
            LIVE
          </div>
        )}
      </div>
    </div>
  );
};

export default WebcamMonitor;