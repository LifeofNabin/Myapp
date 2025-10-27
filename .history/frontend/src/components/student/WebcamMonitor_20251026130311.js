import React, { useState, useEffect, useRef } from 'react';
import { Holistic } from '@mediapipe/holistic';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import * as tf from '@tensorflow/tfjs';
import {
  Camera,
  CameraOff,
  Minimize2,
  Maximize2,
  AlertTriangle,
  Eye,
  User,
  Volume2,
  Phone
} from 'lucide-react';

const WebcamMonitor = ({ session }) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [metrics, setMetrics] = useState({
    presence: 'Not detected',
    posture: 'Unknown',
    blinkRate: 0,
    blinkCount: 0,
    noiseLevel: 'Low',
    distractions: []
  });
  const [alerts, setAlerts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const holisticRef = useRef(null);
  const cocoModelRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const streamRef = useRef(null);
  
  const lastBlinkTimeRef = useRef(Date.now());
  const blinkCountRef = useRef(0);
  const eyeClosedCountRef = useRef(0);
  const lastPresenceTimeRef = useRef(Date.now());
  const absenceStartRef = useRef(null);

  useEffect(() => {
    initializeCamera();
    initializeAudioMonitoring();

    return () => {
      cleanup();
    };
  }, []);

  const initializeCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: true
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      // Initialize MediaPipe Holistic
      holisticRef.current = new Holistic({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/holistic/${file}`
      });

      holisticRef.current.setOptions({
        modelComplexity: 1,
        smoothLandmarks: true,
        enableSegmentation: false,
        smoothSegmentation: false,
        refineFaceLandmarks: true,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5
      });

      holisticRef.current.onResults(onHolisticResults);

      // Initialize COCO-SSD for object detection
      await tf.ready();
      cocoModelRef.current = await cocoSsd.load();

      setIsLoading(false);
      startProcessing();
    } catch (error) {
      console.error('Error initializing camera:', error);
      addAlert('Camera initialization failed', 'error');
      setIsLoading(false);
    }
  };

  const initializeAudioMonitoring = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
      analyserRef.current = audioContextRef.current.createAnalyser();
      
      const source = audioContextRef.current.createMediaStreamSource(stream);
      source.connect(analyserRef.current);
      analyserRef.current.fftSize = 256;

      monitorAudio();
    } catch (error) {
      console.error('Error initializing audio:', error);
    }
  };

  const startProcessing = () => {
    if (!videoRef.current || !holisticRef.current) return;

    const processFrame = async () => {
      if (videoRef.current && videoRef.current.readyState === 4) {
        // Send to MediaPipe Holistic
        await holisticRef.current.send({ image: videoRef.current });

        // Object detection every 2 seconds
        if (Math.random() > 0.95) {
          detectObjects();
        }
      }
      requestAnimationFrame(processFrame);
    };

    processFrame();
  };

  const onHolisticResults = (results) => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;

    // Draw video frame
    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);

    // Analyze face landmarks
    if (results.faceLandmarks) {
      analyzeFace(results.faceLandmarks);
      drawFaceLandmarks(ctx, results.faceLandmarks);
    } else {
      checkAbsence();
    }

    // Analyze posture
    if (results.poseLandmarks) {
      analyzePosture(results.poseLandmarks);
      drawPoseLandmarks(ctx, results.poseLandmarks);
    }

    ctx.restore();
  };

  const analyzeFace = (landmarks) => {
    // Reset absence tracking
    lastPresenceTimeRef.current = Date.now();
    absenceStartRef.current = null;

    setMetrics(prev => ({ ...prev, presence: 'Present' }));

    // Detect blinks using eye landmarks
    const leftEye = {
      upper: landmarks[159],
      lower: landmarks[145]
    };
    const rightEye = {
      upper: landmarks[386],
      lower: landmarks[374]
    };

    const leftEyeHeight = Math.abs(leftEye.upper.y - leftEye.lower.y);
    const rightEyeHeight = Math.abs(rightEye.upper.y - rightEye.lower.y);
    const avgEyeHeight = (leftEyeHeight + rightEyeHeight) / 2;

    // Blink threshold
    if (avgEyeHeight < 0.015) {
      eyeClosedCountRef.current++;
      if (eyeClosedCountRef.current > 2) {
        // Blink detected
        blinkCountRef.current++;
        eyeClosedCountRef.current = 0;
        
        // Calculate blink rate (blinks per minute)
        const timeSinceStart = (Date.now() - lastBlinkTimeRef.current) / 1000 / 60;
        const blinkRate = Math.round(blinkCountRef.current / Math.max(timeSinceStart, 0.1));
        
        setMetrics(prev => ({
          ...prev,
          blinkCount: blinkCountRef.current,
          blinkRate: blinkRate
        }));
      }
    } else {
      eyeClosedCountRef.current = 0;
    }
  };

  const analyzePosture = (landmarks) => {
    // Get shoulder and nose positions
    const leftShoulder = landmarks[11];
    const rightShoulder = landmarks[12];
    const nose = landmarks[0];

    if (!leftShoulder || !rightShoulder || !nose) return;

    // Calculate shoulder midpoint
    const shoulderMidY = (leftShoulder.y + rightShoulder.y) / 2;
    const shoulderWidth = Math.abs(leftShoulder.x - rightShoulder.x);

    // Check posture
    const headShoulderDiff = nose.y - shoulderMidY;
    
    let posture = 'Good posture';
    
    // Slouching detection
    if (headShoulderDiff < -0.1) {
      posture = 'Slouching';
      addAlert('Poor posture detected - sit up straight', 'warning');
    }
    // Leaning forward
    else if (nose.z && nose.z < -0.1) {
      posture = 'Leaning forward';
      addAlert('Leaning too close to screen', 'warning');
    }
    // Leaning back
    else if (nose.z && nose.z > 0.1) {
      posture = 'Leaning back';
    }
    // Tilted head
    else if (Math.abs(leftShoulder.y - rightShoulder.y) > 0.05) {
      posture = 'Head tilted';
    }

    setMetrics(prev => ({ ...prev, posture }));
  };

  const checkAbsence = () => {
    if (!absenceStartRef.current) {
      absenceStartRef.current = Date.now();
    }

    const absenceDuration = (Date.now() - absenceStartRef.current) / 1000;

    if (absenceDuration > 30) {
      setMetrics(prev => ({ ...prev, presence: 'Absent' }));
      addAlert('Student not detected for 30+ seconds', 'error');
    } else {
      setMetrics(prev => ({ ...prev, presence: 'Not detected' }));
    }
  };

  const detectObjects = async () => {
    if (!cocoModelRef.current || !videoRef.current) return;

    try {
      const predictions = await cocoModelRef.current.detect(videoRef.current);
      
      const distractions = predictions
        .filter(p => ['cell phone', 'book', 'laptop', 'bottle'].includes(p.class) && p.score > 0.6)
        .map(p => p.class);

      if (distractions.length > 0) {
        setMetrics(prev => ({ ...prev, distractions }));
        
        if (distractions.includes('cell phone')) {
          addAlert('Phone detected - stay focused', 'warning');
        }
      } else {
        setMetrics(prev => ({ ...prev, distractions: [] }));
      }
    } catch (error) {
      console.error('Object detection error:', error);
    }
  };

  const monitorAudio = () => {
    if (!analyserRef.current) return;

    const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);

    const checkNoise = () => {
      analyserRef.current.getByteFrequencyData(dataArray);
      const average = dataArray.reduce((a, b) => a + b) / dataArray.length;

      let noiseLevel = 'Low';
      if (average > 150) {
        noiseLevel = 'High';
        addAlert('High noise level detected', 'warning');
      } else if (average > 100) {
        noiseLevel = 'Medium';
      }

      setMetrics(prev => ({ ...prev, noiseLevel }));
      setTimeout(checkNoise, 2000);
    };

    checkNoise();
  };

  const drawFaceLandmarks = (ctx, landmarks) => {
    ctx.fillStyle = 'rgba(0, 255, 0, 0.5)';
    landmarks.forEach(landmark => {
      ctx.beginPath();
      ctx.arc(
        landmark.x * ctx.canvas.width,
        landmark.y * ctx.canvas.height,
        2,
        0,
        2 * Math.PI
      );
      ctx.fill();
    });
  };

  const drawPoseLandmarks = (ctx, landmarks) => {
    ctx.strokeStyle = 'rgba(0, 150, 255, 0.7)';
    ctx.lineWidth = 2;

    // Draw skeleton connections
    const connections = [
      [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
      [11, 23], [12, 24], [23, 24], [23, 25], [25, 27],
      [24, 26], [26, 28]
    ];

    connections.forEach(([start, end]) => {
      const startPoint = landmarks[start];
      const endPoint = landmarks[end];
      if (startPoint && endPoint) {
        ctx.beginPath();
        ctx.moveTo(startPoint.x * ctx.canvas.width, startPoint.y * ctx.canvas.height);
        ctx.lineTo(endPoint.x * ctx.canvas.width, endPoint.y * ctx.canvas.height);
        ctx.stroke();
      }
    });
  };

  const addAlert = (message, type) => {
    const newAlert = { message, type, timestamp: Date.now() };
    setAlerts(prev => [newAlert, ...prev.slice(0, 4)]);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
      setAlerts(prev => prev.filter(a => a.timestamp !== newAlert.timestamp));
    }, 5000);
  };

  const cleanup = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
    }
    if (holisticRef.current) {
      holisticRef.current.close();
    }
  };

  const toggleCamera = () => {
    if (streamRef.current) {
      const videoTrack = streamRef.current.getVideoTracks()[0];
      videoTrack.enabled = !videoTrack.enabled;
      setCameraEnabled(videoTrack.enabled);
    }
  };

  const getStatusColor = (status) => {
    if (status === 'Present' || status === 'Good posture') return 'text-green-500';
    if (status === 'Not detected' || status === 'Unknown') return 'text-yellow-500';
    return 'text-red-500';
  };

  if (isMinimized) {
    return (
      <div className="fixed bottom-4 right-4 bg-gray-800 rounded-lg shadow-2xl p-4 w-80">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-white font-semibold">Monitor</h3>
          <button
            onClick={() => setIsMinimized(false)}
            className="p-1 hover:bg-gray-700 rounded text-white"
          >
            <Maximize2 className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="bg-gray-700 rounded p-2">
            <p className="text-gray-400 text-xs">Presence</p>
            <p className={`font-semibold ${getStatusColor(metrics.presence)}`}>
              {metrics.presence}
            </p>
          </div>
          <div className="bg-gray-700 rounded p-2">
            <p className="text-gray-400 text-xs">Posture</p>
            <p className={`font-semibold ${getStatusColor(metrics.posture)}`}>
              {metrics.posture}
            </p>
          </div>
          <div className="bg-gray-700 rounded p-2">
            <p className="text-gray-400 text-xs">Blinks</p>
            <p className="text-white font-semibold">{metrics.blinkCount}</p>
          </div>
          <div className="bg-gray-700 rounded p-2">
            <p className="text-gray-400 text-xs">Noise</p>
            <p className="text-white font-semibold">{metrics.noiseLevel}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full bg-gray-900 flex flex-col">
      {/* Header */}
      <div className="bg-gray-800 p-4 flex items-center justify-between border-b border-gray-700">
        <h3 className="text-white font-semibold flex items-center">
          <Camera className="h-5 w-5 mr-2" />
          Live Monitoring
        </h3>
        <div className="flex space-x-2">
          <button
            onClick={toggleCamera}
            className="p-2 hover:bg-gray-700 rounded text-white"
          >
            {cameraEnabled ? <Camera className="h-5 w-5" /> : <CameraOff className="h-5 w-5" />}
          </button>
          <button
            onClick={() => setIsMinimized(true)}
            className="p-2 hover:bg-gray-700 rounded text-white"
          >
            <Minimize2 className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Video Feed */}
      <div className="relative bg-black">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full hidden"
        />
        <canvas
          ref={canvasRef}
          className="w-full"
        />
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-900 bg-opacity-75">
            <div className="text-center text-white">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-3"></div>
              <p>Initializing camera...</p>
            </div>
          </div>
        )}
      </div>

      {/* Metrics */}
      <div className="flex-1 p-4 overflow-y-auto">
        <div className="space-y-4">
          {/* Presence */}
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-400 text-sm flex items-center">
                <User className="h-4 w-4 mr-2" />
                Presence
              </span>
              <span className={`font-semibold ${getStatusColor(metrics.presence)}`}>
                {metrics.presence}
              </span>
            </div>
          </div>

          {/* Posture */}
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-400 text-sm">Posture</span>
              <span className={`font-semibold ${getStatusColor(metrics.posture)}`}>
                {metrics.posture}
              </span>
            </div>
          </div>

          {/* Blinks */}
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-400 text-sm flex items-center">
                <Eye className="h-4 w-4 mr-2" />
                Blink Rate
              </span>
              <span className="text-white font-semibold">{metrics.blinkRate}/min</span>
            </div>
            <div className="text-xs text-gray-500">
              Total blinks: {metrics.blinkCount}
            </div>
          </div>

          {/* Noise Level */}
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-400 text-sm flex items-center">
                <Volume2 className="h-4 w-4 mr-2" />
                Noise Level
              </span>
              <span className="text-white font-semibold">{metrics.noiseLevel}</span>
            </div>
          </div>

          {/* Distractions */}
          {metrics.distractions.length > 0 && (
            <div className="bg-red-900 bg-opacity-30 border border-red-500 rounded-lg p-4">
              <div className="flex items-center mb-2">
                <Phone className="h-4 w-4 mr-2 text-red-500" />
                <span className="text-red-500 font-semibold text-sm">Distractions Detected</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {metrics.distractions.map((item, index) => (
                  <span key={index} className="bg-red-500 text-white text-xs px-2 py-1 rounded">
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Alerts */}
      {alerts.length > 0 && (
        <div className="p-4 space-y-2">
          {alerts.map((alert, index) => (
            <div
              key={index}
              className={`rounded-lg p-3 flex items-start ${
                alert.type === 'error'
                  ? 'bg-red-900 bg-opacity-30 border border-red-500'
                  : 'bg-yellow-900 bg-opacity-30 border border-yellow-500'
              }`}
            >
              <AlertTriangle className={`h-5 w-5 mr-2 flex-shrink-0 ${
                alert.type === 'error' ? 'text-red-500' : 'text-yellow-500'
              }`} />
              <span className={`text-sm ${
                alert.type === 'error' ? 'text-red-200' : 'text-yellow-200'
              }`}>
                {alert.message}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default WebcamMonitor;