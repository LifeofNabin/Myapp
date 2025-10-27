// FILE PATH: frontend/src/hooks/useWebcam.js
// --- PASTE THIS ENTIRE, COMPLETE FILE ---

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';

const DEFAULT_CONFIG = {
  video: {
    width: { ideal: 640 },
    height: { ideal: 480 },
    frameRate: { ideal: 30, max: 60 },
    facingMode: 'user'
  },
  audio: false
};

const useWebcam = (videoRef, config = {}) => {
  const [stream, setStream] = useState(null);
  const [isActive, setIsActive] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [permissionState, setPermissionState] = useState('prompt');
  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState(null);
  
  const streamRef = useRef(null);
  const retryTimeoutRef = useRef(null);
  const mediaConfig = { ...DEFAULT_CONFIG, ...config };

  const checkPermission = useCallback(async () => {
    try {
      if (!navigator.permissions) return 'prompt';
      const result = await navigator.permissions.query({ name: 'camera' });
      setPermissionState(result.state);
      result.onchange = () => setPermissionState(result.state);
      return result.state;
    } catch (err) {
      console.warn('Permission API not supported:', err);
      return 'prompt';
    }
  }, []);

  const getVideoDevices = useCallback(async () => {
    try {
      const deviceList = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = deviceList.filter(device => device.kind === 'videoinput');
      setDevices(videoDevices);
      if (videoDevices.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(videoDevices[0].deviceId);
      }
      return videoDevices;
    } catch (err) {
      console.error('Error enumerating devices:', err);
      return [];
    }
  }, [selectedDeviceId]);

  const stopWebcam = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      streamRef.current = null;
      setStream(null);
      setIsActive(false);
      console.log('⏹️ Webcam stopped');
    }
  }, [videoRef]);

  const startWebcam = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    stopWebcam();

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Webcam not supported in this browser');
      }
      const constraints = { ...mediaConfig, video: { ...mediaConfig.video, ...(selectedDeviceId && { deviceId: { exact: selectedDeviceId } }) } };
      const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = mediaStream;
      setStream(mediaStream);
      setPermissionState('granted');

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await new Promise((resolve, reject) => {
          videoRef.current.onloadedmetadata = () => {
            videoRef.current.play().then(resolve).catch(reject);
          };
        });
      }
      
      await getVideoDevices();
      setIsActive(true);
      console.log('✅ Webcam started successfully');
      return mediaStream;
    } catch (err) {
      console.error('❌ Webcam error:', err);
      let errorMessage = 'Failed to access webcam';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') errorMessage = 'Camera permission denied. Please allow camera access.';
      else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') errorMessage = 'No camera device found.';
      else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') errorMessage = 'Camera is already in use by another application.';
      setError({ message: errorMessage, name: err.name, original: err });
      setIsActive(false);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [mediaConfig, selectedDeviceId, getVideoDevices, stopWebcam, videoRef]);

  const restartWebcam = useCallback(async () => {
    await stopWebcam();
    await new Promise(resolve => setTimeout(resolve, 100));
    return startWebcam();
  }, [stopWebcam, startWebcam]);

  const switchDevice = useCallback(async (deviceId) => {
    setSelectedDeviceId(deviceId);
    if (isActive) {
      await restartWebcam();
    }
  }, [isActive, restartWebcam]);

  const takeSnapshot = useCallback(() => {
    if (!videoRef.current || !isActive) return null;
    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      return { dataUrl: canvas.toDataURL('image/jpeg', 0.9), canvas };
    } catch (err) {
      console.error('Error taking snapshot:', err);
      return null;
    }
  }, [isActive, videoRef]);
  
  const isWebcamSupported = useCallback(() => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia), []);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (isActive) {
        if (document.hidden) videoRef.current?.pause();
        else videoRef.current?.play();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isActive, videoRef]);

  useEffect(() => {
    checkPermission();
    return () => {
      stopWebcam();
      if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current);
    };
  }, [checkPermission, stopWebcam]);

  const memoizedValue = useMemo(() => ({
    stream,
    isActive,
    isLoading,
    error,
    permissionState,
    devices,
    selectedDeviceId,
    startWebcam,
    stopWebcam,
    restartWebcam,
    switchDevice,
    takeSnapshot,
    isSupported: isWebcamSupported(),
    hasMultipleCameras: devices.length > 1
  }), [stream, isActive, isLoading, error, permissionState, devices, selectedDeviceId, startWebcam, stopWebcam, restartWebcam, switchDevice, takeSnapshot, isWebcamSupported]);

  return memoizedValue;
};

export default useWebcam;