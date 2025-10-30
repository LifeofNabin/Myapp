// FILE: frontend/src/services/api.js
// ✅ UPDATED VERSION: Fixed PDF upload for express-fileupload

import axios from 'axios';

// Create a single, configured axios instance to be used everywhere
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

// --- Interceptors for Logging and Token Refresh ---

// 1. Request Interceptor: Injects token and logs outgoing requests
api.interceptors.request.use(
  (config) => {
    console.log('📤 API Request:', {
      method: config.method?.toUpperCase(),
      url: config.url,
    });
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    console.error('❌ Request Error:', error);
    return Promise.reject(error);
  }
);

// 2. Response Interceptor: Handles token refresh logic and logs responses
api.interceptors.response.use(
  (response) => {
    console.log('📥 API Response:', {
      method: response.config.method?.toUpperCase(),
      url: response.config.url,
      status: response.status,
    });
    return response;
  },
  async (error) => {
    console.log('📥 API Error Response:', {
      url: error.config?.url,
      status: error.response?.status,
    });

    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshToken = localStorage.getItem('refreshToken');
        if (refreshToken) {
          const response = await axios.post(`${process.env.REACT_APP_API_URL}/auth/refresh`, { refreshToken });
          const { accessToken } = response.data;
          localStorage.setItem('token', accessToken);
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);


// --- API Service Definitions ---

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: (refreshToken) => api.post('/auth/logout', { refreshToken }),
  getCurrentUser: () => api.get('/auth/me'),
  changePassword: (data) => api.post('/auth/change-password', data),
};

export const roomsAPI = {
  getAll: () => api.get('/rooms'),
  getById: (id) => api.get(`/rooms/${id}`),
  create: (data) => api.post('/rooms', data),
  update: (id, data) => api.put(`/rooms/${id}`, data),
  delete: (id) => api.delete(`/rooms/${id}`),
  joinRoom: (code) => api.post('/rooms/join', { code }),
  
  // ✅ FIXED: Remove Content-Type header - let axios set it automatically with boundary
  uploadPDF: (roomId, formData) => {
    return api.post(`/rooms/${roomId}/pdf/upload`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      transformRequest: [
        (data, headers) => {
          // Let browser set Content-Type with boundary
          delete headers['Content-Type'];
          return data;
        }
      ],
    });
  },
  
  addStudent: (roomId, email) => api.post(`/rooms/${roomId}/add-student`, { studentEmail: email }),
  removeStudent: (roomId, studentId) => api.post(`/rooms/${roomId}/remove-student`, { studentId }),
  getStudents: (roomId) => api.get(`/rooms/${roomId}/students`),
  getMetrics: (roomId) => api.get(`/rooms/${roomId}/metrics`),
  getStats: () => api.get('/rooms/stats'),
};

export const routinesAPI = {
  getAll: () => api.get('/routines'),
  getById: (id) => api.get(`/routines/${id}`),
  create: (data) => api.post('/routines', data),
  update: (id, data) => api.put(`/routines/${id}`, data),
  delete: (id) => api.delete(`/routines/${id}`),
  uploadPDF: (routineId, formData) => api.post(`/routines/${routineId}/upload`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  uploadPDFs: (formData) => api.post('/routines/upload-pdfs', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  uploadSubjectPDF: (routineId, formData) => api.post(`/routines/${routineId}/upload-subject-pdf`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
};

export const sessionsAPI = {
  startSession: (data) => api.post('/sessions', data),
  endSession: (sessionId) => api.patch(`/sessions/${sessionId}/end`),
  getById: (sessionId) => api.get(`/sessions/${sessionId}`),
  getRecent: () => api.get('/sessions/recent'),
  getActiveSession: () => api.get('/sessions/active/current'),
  getMetrics: (sessionId) => api.get(`/sessions/${sessionId}/metrics`),
  deleteSession: (sessionId) => api.delete(`/sessions/${sessionId}`),
  
  // ✅ NEW: Teacher Monitoring endpoints
  getStudentSessions: (roomId, studentId) => api.get(`/sessions/room/${roomId}/student/${studentId}`),
  getRoomSummary: (roomId) => api.get(`/sessions/room/${roomId}/summary`),
  
  // ✅ NEW: Achievements endpoint
  getAchievements: (studentId) => api.get(`/sessions/student/${studentId}/achievements`),
};

export const interactionsAPI = {
  saveInteraction: (sessionId, type, data) => api.post(`/interactions/${sessionId}`, { type, data }),
  saveBatch: (sessionId, interactions) => api.post(`/interactions/${sessionId}/batch`, { interactions }),
  getInteractionsBySession: (sessionId) => api.get(`/interactions/${sessionId}`),
  getOverallAnalytics: () => api.get('/interactions/analytics/overall'),
  deleteInteraction: (interactionId) => api.delete(`/interactions/${interactionId}`),
};

export const aiAPI = {
  generateInsights: (sessionId) => api.post('/ai/generate-insights', { sessionId }),
  getSummary: (data) => api.post('/ai/summary', data),
};

export const analyticsAPI = {
  getOverallAnalytics: (params = {}) => api.get('/analytics/analytics', { params }),
  getTrends: (params = {}) => {
    if (typeof params === 'string') params = { period: params };
    return api.get('/analytics/trends', { params });
  },
  getStudyPatterns: (params = {}) => {
    if (typeof params === 'string') params = { period: params };
    return api.get('/analytics/study-patterns', { params });
  },
  getEngagementAnalysis: (params = {}) => {
    if (typeof params === 'string') params = { period: params };
    return api.get('/analytics/engagement-analysis', { params });
  },
  getHealthReport: (params = {}) => {
    if (typeof params === 'string') params = { period: params };
    return api.get('/analytics/health-report', { params });
  },
  getProductivityScore: (params = {}) => {
    if (typeof params === 'string') params = { period: params };
    return api.get('/analytics/productivity-score', { params });
  },
};

export const metricsAPI = {
  getRoomMetrics: (roomId) => api.get(`/metrics/room/${roomId}`),
  getStudentMetrics: (studentId, params = {}) => api.get(`/metrics/student/${studentId}`, { params }),
  getLiveMetrics: (roomId) => api.get(`/metrics/room/${roomId}/live`),
  getSessionMetrics: (sessionId) => api.get(`/sessions/${sessionId}/metrics`),
  getOverallMetrics: (params = {}) => api.get('/metrics/overall', { params }),
  getBySession: (sessionId) => api.get(`/metrics/session/${sessionId}`),
};

export const highlightsAPI = {
  getBySession: (sessionId) => api.get(`/highlights/session/${sessionId}`),
  create: (data) => api.post('/highlights', data),
  delete: (highlightId) => api.delete(`/highlights/${highlightId}`),
  getByRoom: (roomId) => api.get(`/highlights/room/${roomId}`),
  getByStudent: (studentId) => api.get(`/highlights/student/${studentId}`),
};

// Default export the configured api instance
export default api;