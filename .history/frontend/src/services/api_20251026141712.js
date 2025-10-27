// frontend/src/services/api.js
import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

// Create axios instance
const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle token expiration without direct redirect
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status === 401 &&
      error.response?.data?.expired &&
      !originalRequest._retry
    ) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem('refreshToken');
        const response = await axios.post(`${API_URL}/api/auth/refresh`, {
          refreshToken,
        });

        const { accessToken } = response.data;
        localStorage.setItem('accessToken', accessToken);

        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        // Refresh failed, logout user without using window.location.href
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');

        // Custom error to signal components to handle logout
        const logoutError = new Error('Session Expired: Refresh token failed.');
        logoutError.forceLogout = true;
        return Promise.reject(logoutError);
      }
    }

    return Promise.reject(error);
  }
);

// Auth APIs
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: (refreshToken) => api.post('/auth/logout', { refreshToken }),
  getCurrentUser: () => api.get('/auth/me'),
};

// Room APIs
export const roomAPI = {
  create: (data) => api.post('/rooms/create', data),
  getAll: () => api.get('/rooms'),
  getById: (roomId) => api.get(`/rooms/${roomId}`),
  join: (code) => api.post('/rooms/join', { code }),
  addStudent: (roomId, studentEmail) => 
    api.post(`/rooms/${roomId}/add-student`, { studentEmail }),
  removeStudent: (roomId, studentId) => 
    api.post(`/rooms/${roomId}/remove-student`, { studentId }),
  uploadPDF: (roomId, file) => {
    const formData = new FormData();
    formData.append('pdf', file);
    return api.post(`/rooms/${roomId}/pdf/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  downloadPDF: (roomId) => 
    api.get(`/rooms/${roomId}/pdf/download`, { responseType: 'blob' }),
  deletePDF: (roomId) => api.delete(`/rooms/${roomId}/pdf`),
  sendNotification: (roomId, message) => 
    api.post(`/rooms/${roomId}/notify`, { message }),
  startSession: (roomId) => api.post(`/rooms/${roomId}/session/start`),
  endSession: (roomId, sessionId) => 
    api.post(`/rooms/${roomId}/session/${sessionId}/end`),
  getReport: (roomId, startDate, endDate) => 
    api.get(`/rooms/${roomId}/report`, { params: { startDate, endDate } }),
  getActiveSessions: (roomId) => api.get(`/rooms/${roomId}/active-sessions`),
};

// Routine APIs
export const routineAPI = {
  create: (data) => api.post('/selfstudy/routines', data),
  getAll: (status) => api.get('/selfstudy/routines', { params: { status } }),
  getById: (routineId) => api.get(`/selfstudy/routines/${routineId}`),
  startSession: (routineId, subjectName) => 
    api.post(`/selfstudy/routines/${routineId}/start`, { subject_name: subjectName }),
  uploadPDF: (routineId, sessionId, file) => {
    const formData = new FormData();
    formData.append('pdf', file);
    return api.post(
      `/selfstudy/routines/${routineId}/session/${sessionId}/upload-pdf`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
  },
  downloadPDF: (routineId, sessionId, pdfIndex) =>
    api.get(`/selfstudy/routines/${routineId}/session/${sessionId}/pdf/${pdfIndex}`, {
      responseType: 'blob',
    }),
  endSession: (routineId, sessionId) => 
    api.post(`/selfstudy/routines/${routineId}/end`, { sessionId }),
  getReport: (routineId) => api.get(`/selfstudy/routines/${routineId}/report`),
  shareReport: (routineId, shareType, target) =>
    api.post(`/selfstudy/routines/${routineId}/share`, { shareType, target }),
  getSuggestedTimes: () => api.get('/selfstudy/suggest-times'),
};

// Interaction APIs
export const interactionAPI = {
  addInteraction: (sessionId, type, data) =>
    api.post(`/interactions/session/${sessionId}`, { type, data }),
  addBatch: (sessionId, interactions) =>
    api.post(`/interactions/session/${sessionId}/batch`, { interactions }),
  getSessionInteractions: (sessionId, type) =>
    api.get(`/interactions/session/${sessionId}`, { params: { type } }),
  getAnalytics: (sessionId) => api.get(`/interactions/session/${sessionId}/analytics`),
  getHighlights: (sessionId) => api.get(`/interactions/session/${sessionId}/highlights`),
};

// AI APIs
export const aiAPI = {
  categorizeHighlights: (highlights) =>
    api.post('/ai/categorize-highlights', { highlights }),
  predictEngagement: (metrics) => api.post('/ai/predict-engagement', metrics),
  getSuggestPassword: () => api.get('/ai/suggest-password'),
  getSessionInsights: (sessionId) => api.post('/ai/session-insights', { sessionId }),
};

export default api;
