// FILE: frontend/src/services/api.js
// ✅ FIXED: Added createSession alias and missing methods

import axios from 'axios';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

// Request Interceptor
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

// Response Interceptor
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

// API Services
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
  uploadPDF: (roomId, formData) => api.post(`/rooms/${roomId}/pdf/upload`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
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

// ✅ FIXED: Added createSession as alias + missing methods
export const sessionsAPI = {
  // Main methods
  startSession: (data) => api.post('/sessions', data),
  createSession: (data) => api.post('/sessions', data), // ✅ ADDED: Alias for startSession
  endSession: (sessionId) => api.patch(`/sessions/${sessionId}/end`),
  getById: (sessionId) => api.get(`/sessions/${sessionId}`),
  getRecent: () => api.get('/sessions/recent'),
  getActiveSession: () => api.get('/sessions/active/current'),
  
  // ✅ ADDED: Missing methods
  getAll: () => api.get('/sessions'),
  update: (sessionId, data) => api.patch(`/sessions/${sessionId}`, data),
  getByRoom: (roomId) => api.get(`/sessions/room/${roomId}`),
  getByStudent: (studentId) => api.get(`/sessions/student/${studentId}`),
};

export const interactionsAPI = {
  saveInteraction: (sessionId, type, data) => api.post(`/interactions/${sessionId}`, { type, data }),
  saveBatch: (sessionId, interactions) => api.post(`/interactions/${sessionId}/batch`, { interactions }),
  getInteractionsBySession: (sessionId) => api.get(`/interactions/${sessionId}`),
  getOverallAnalytics: () => api.get('/interactions/analytics/overall'),
  deleteInteraction: (interactionId) => api.delete(`/interactions/${interactionId}`),
  shareReport: (data) => api.post('/interactions/share-report', data),
  getSessionAnalytics: (sessionId) => api.get(`/interactions/${sessionId}/analytics`),
};

export const aiAPI = {
  generateInsights: (sessionId) => api.post('/ai/generate-insights', { sessionId }),
  getSummary: (data) => api.post('/ai/summary', data),
  analyzeSession: (sessionId) => api.post('/ai/analyze-session', { sessionId }),
  getRecommendations: (data) => api.post('/ai/recommendations', data),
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
  getComparison: (params = {}) => {
    if (typeof params === 'string') params = { period: params };
    return api.get('/analytics/comparison', { params });
  },
  getMaterialAnalytics: (materialId) => api.get(`/analytics/material/${materialId}`),
};

// ✅ ADDED: Metrics API for detailed session metrics
export const metricsAPI = {
  saveMetric: (data) => api.post('/metrics', data),
  getBySession: (sessionId) => api.get(`/metrics/session/${sessionId}`),
  getRecent: (sessionId, minutes = 5) => api.get(`/metrics/session/${sessionId}/recent?minutes=${minutes}`),
  getSummary: (sessionId) => api.get(`/metrics/session/${sessionId}/summary`),
};

// ✅ ADDED: Highlights API
export const highlightsAPI = {
  create: (data) => api.post('/highlights', data),
  getAll: () => api.get('/highlights'),
  getBySession: (sessionId) => api.get(`/highlights/session/${sessionId}`),
  update: (id, data) => api.put(`/highlights/${id}`, data),
  delete: (id) => api.delete(`/highlights/${id}`),
};

// ✅ ADDED: Annotations API
export const annotationsAPI = {
  create: (data) => api.post('/annotations', data),
  getAll: () => api.get('/annotations'),
  getBySession: (sessionId) => api.get(`/annotations/session/${sessionId}`),
  update: (id, data) => api.put(`/annotations/${id}`, data),
  delete: (id) => api.delete(`/annotations/${id}`),
};

export default api;