import { io } from 'socket.io-client';

const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000';

class SocketService {
  constructor() {
    this.socket = null;
  }

  connect() {
    if (!this.socket) {
      this.socket = io(SOCKET_URL, {
        autoConnect: true,
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionAttempts: 5,
      });

      this.socket.on('connect', () => {
        console.log('Socket connected:', this.socket.id);
      });

      this.socket.on('disconnect', () => {
        console.log('Socket disconnected');
      });

      this.socket.on('connect_error', (error) => {
        console.error('Socket connection error:', error);
      });
    }
    return this.socket;
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  joinRoom(roomId) {
    if (this.socket) {
      this.socket.emit('join-room', roomId);
    }
  }

  leaveRoom(roomId) {
    if (this.socket) {
      this.socket.emit('leave-room', roomId);
    }
  }

  // Webcam metrics
  sendWebcamMetrics(data) {
    if (this.socket) {
      this.socket.emit('webcam-metrics', data);
    }
  }

  onWebcamUpdate(callback) {
    if (this.socket) {
      this.socket.on('student-webcam-update', callback);
    }
  }

  // Absence alerts
  onAbsenceAlert(callback) {
    if (this.socket) {
      this.socket.on('student-absence-alert', callback);
    }
  }

  // Interactions
  sendInteraction(data) {
    if (this.socket) {
      this.socket.emit('student-interaction', data);
    }
  }

  onInteractionUpdate(callback) {
    if (this.socket) {
      this.socket.on('interaction-update', callback);
    }
  }

  // Notifications
  onNotification(callback) {
    if (this.socket) {
      this.socket.on('notification', callback);
    }
  }

  sendTeacherMessage(data) {
    if (this.socket) {
      this.socket.emit('teacher-message', data);
    }
  }

  // PDF uploaded
  onPDFUploaded(callback) {
    if (this.socket) {
      this.socket.on('pdf-uploaded', callback);
    }
  }

  // Student joined/left
  onStudentJoined(callback) {
    if (this.socket) {
      this.socket.on('student-joined', callback);
    }
  }

  onStudentLeft(callback) {
    if (this.socket) {
      this.socket.on('student-left', callback);
    }
  }

  // Remove listeners
  off(event) {
    if (this.socket) {
      this.socket.off(event);
    }
  }

  // Get socket instance
  getSocket() {
    return this.socket;
  }
}

const socketService = new SocketService();
export default socketService;