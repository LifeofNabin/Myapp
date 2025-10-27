import { Holistic } from '@mediapipe/holistic';
import { Camera } from '@mediapipe/camera_utils';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import '@tensorflow/tfjs';

// Initialize MediaPipe Holistic for posture and blink detection
export const initializeMediaPipe = (videoElement, onResults) => {
  const holistic = new Holistic({
    locateFile: (file) => {
      return `https://cdn.jsdelivr.net/npm/@mediapipe/holistic/${file}`;
    },
  });

  holistic.setOptions({
    modelComplexity: 1,
    smoothLandmarks: true,
    enableSegmentation: false,
    smoothSegmentation: false,
    refineFaceLandmarks: true,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });

  holistic.onResults(onResults);

  const camera = new Camera(videoElement, {
    onFrame: async () => {
      await holistic.send({ image: videoElement });
    },
    width: 640,
    height: 480,
  });

  camera.start();

  return { holistic, camera };
};

// Detect posture from pose landmarks
export const detectPosture = (poseLandmarks) => {
  if (!poseLandmarks) return { posture: 'unknown', angle: 0 };

  // Get shoulder and nose landmarks
  const leftShoulder = poseLandmarks[11];
  const rightShoulder = poseLandmarks[12];
  const nose = poseLandmarks[0];

  if (!leftShoulder || !rightShoulder || !nose) {
    return { posture: 'unknown', angle: 0 };
  }

  // Calculate angle between shoulders and nose
  const shoulderMidpoint = {
    y: (leftShoulder.y + rightShoulder.y) / 2,
  };

  const verticalDiff = Math.abs(nose.y - shoulderMidpoint.y);

  // Classify posture
  let posture = 'upright';
  if (verticalDiff < 0.15) {
    posture = 'slouched';
  } else if (verticalDiff > 0.25) {
    posture = 'leaning_back';
  }

  return { posture, angle: Math.round(verticalDiff * 100) };
};

// Detect blinks from face landmarks
export const detectBlinks = (faceLandmarks) => {
  if (!faceLandmarks) return { blinking: false, leftEAR: 0, rightEAR: 0 };

  // Eye Aspect Ratio (EAR) calculation
  const calculateEAR = (eye) => {
    const vertical1 = Math.hypot(
      eye[1].x - eye[5].x,
      eye[1].y - eye[5].y
    );
    const vertical2 = Math.hypot(
      eye[2].x - eye[4].x,
      eye[2].y - eye[4].y
    );
    const horizontal = Math.hypot(
      eye[0].x - eye[3].x,
      eye[0].y - eye[3].y
    );

    return (vertical1 + vertical2) / (2.0 * horizontal);
  };

  // Left eye landmarks (indices for MediaPipe face mesh)
  const leftEye = [
    faceLandmarks[33],
    faceLandmarks[160],
    faceLandmarks[158],
    faceLandmarks[133],
    faceLandmarks[153],
    faceLandmarks[144],
  ];

  // Right eye landmarks
  const rightEye = [
    faceLandmarks[362],
    faceLandmarks[385],
    faceLandmarks[387],
    faceLandmarks[263],
    faceLandmarks[373],
    faceLandmarks[380],
  ];

  const leftEAR = calculateEAR(leftEye);
  const rightEAR = calculateEAR(rightEye);
  const avgEAR = (leftEAR + rightEAR) / 2;

  // EAR threshold for blink detection
  const EAR_THRESHOLD = 0.2;
  const blinking = avgEAR < EAR_THRESHOLD;

  return { blinking, leftEAR, rightEAR, avgEAR };
};

// Detect presence (face detected)
export const detectPresence = (faceLandmarks) => {
  return faceLandmarks && faceLandmarks.length > 0;
};

// Initialize COCO-SSD for object detection
let cocoModel = null;

export const initializeObjectDetection = async () => {
  if (!cocoModel) {
    cocoModel = await cocoSsd.load();
  }
  return cocoModel;
};

// Detect objects (distractions)
export const detectObjects = async (videoElement) => {
  if (!cocoModel) {
    await initializeObjectDetection();
  }

  const predictions = await cocoModel.detect(videoElement);
  
  // Filter for common distractions
  const distractionObjects = ['cell phone', 'book', 'cup', 'bottle', 'remote'];
  const detectedDistractions = predictions
    .filter(p => distractionObjects.includes(p.class) && p.score > 0.6)
    .map(p => p.class);

  return detectedDistractions;
};

// Audio noise detection
export const initializeAudioDetection = async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const analyser = audioContext.createAnalyser();
    const microphone = audioContext.createMediaStreamSource(stream);
    
    analyser.smoothingTimeConstant = 0.8;
    analyser.fftSize = 1024;
    microphone.connect(analyser);

    return { audioContext, analyser, stream };
  } catch (error) {
    console.error('Audio detection error:', error);
    return null;
  }
};

export const detectNoise = (analyser) => {
  if (!analyser) return 'unknown';

  const bufferLength = analyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);
  analyser.getByteFrequencyData(dataArray);

  // Calculate average volume
  const sum = dataArray.reduce((a, b) => a + b, 0);
  const average = sum / bufferLength;

  // Classify noise level
  if (average < 20) return 'low';
  if (average < 50) return 'moderate';
  return 'high';
};

// Blink rate tracker
export class BlinkTracker {
  constructor() {
    this.blinkCount = 0;
    this.startTime = Date.now();
    this.lastBlinkTime = 0;
    this.wasBlinking = false;
  }

  update(isBlinking) {
    const now = Date.now();

    // Detect new blink (transition from open to closed)
    if (isBlinking && !this.wasBlinking) {
      // Avoid counting same blink twice (debounce)
      if (now - this.lastBlinkTime > 200) {
        this.blinkCount++;
        this.lastBlinkTime = now;
      }
    }

    this.wasBlinking = isBlinking;
  }

  getBlinkRate() {
    const elapsedMinutes = (Date.now() - this.startTime) / 60000;
    if (elapsedMinutes < 0.1) return 0;
    return Math.round(this.blinkCount / elapsedMinutes);
  }

  reset() {
    this.blinkCount = 0;
    this.startTime = Date.now();
    this.lastBlinkTime = 0;
    this.wasBlinking = false;
  }
}