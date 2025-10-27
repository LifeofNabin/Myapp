// FILE PATH: frontend/src/services/api.js
// --- PASTE THIS ENTIRE CODE INTO YOUR FILE ---

import axios from 'axios';

// ===========================
// Axios instance configuration
// ===========================
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL, // e.g. http://localhost:5001/api
  headers: { 'Content-Type': 'application/json' },
});

// ===========================
// Request interceptor
// ===========================
api.interceptors.request.use(
  (config) => {
    console.log('📤 API Request:', {
      method: config.method?.toUpperCase(),
      url: config.url,
      fullURL: config.baseURL + config.url,
    });

    const token = localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error) => {
    console.error('📤 Request Error:', error);
    return Promise.reject(error);
  }
);

// ===========================
// Response interceptor
// ===========================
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
      retry: error.config?._retry,
    });

    const originalRequest = error.config;

    // Handle token refresh
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      console.log('🔄 Attempting token refresh...');

      try {
        const refreshToken = localStorage.getItem('refreshToken');
        if (refreshToken) {
          const response = await axios.post(
            `${process.env.REACT_APP_API_URL}/auth/refresh`,
            { refreshToken }
          );

          const { accessToken } = response.data;
          localStorage.setItem('token', accessToken);
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          console.log('✅ Token refreshed, retrying request');
          return api(originalRequest);
        }
      } catch (refreshError) {
        console.error('❌ Token refresh failed:', refreshError);
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        return Promise.reject(refreshError);
      }
    }
    
    // Redirect if still unauthorized after refresh
    if (error.response?.status === 401) {
      console.log('🚪 Unauthorized - redirecting to login');
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      window.location.href = '/login';
    }

    return Promise.reject(error);
  }
);

// ===========================
// Auth API
// ===========================
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => {
    console.log('🔐 authAPI.login called');
    return api.post('/auth/login', data);
  },
  logout: (refreshToken) => api.post('/auth/logout', { refreshToken }),
  getCurrentUser: () => api.get('/auth/me'),
  changePassword: (data) => api.post('/auth/change-password', data),
};

// ===========================
// Rooms API
// ===========================
export const roomsAPI = {
  getAll: () => api.get('/rooms'),
  getById: (id) => api.get(`/rooms/${id}`),
  create: (data) => api.post('/rooms', data),
  update: (id, data) => api.put(`/rooms/${id}`, data),
  delete: (id) => api.delete(`/rooms/${id}`),
  joinRoom: (code) => api.post('/rooms/join', { code }),
  uploadPDF: (roomId, formData) =>
    api.post(`/rooms/${roomId}/pdf/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  addStudent: (roomId, email) =>
    api.post(`/rooms/${roomId}/add-student`, { studentEmail: email }),
  removeStudent: (roomId, studentId) =>
    api.post(`/rooms/${roomId}/remove-student`, { studentId }),
  getStudents: (roomId) => api.get(`/rooms/${roomId}/students`),
  getMetrics: (roomId) => api.get(`/rooms/${roomId}/metrics`),
  getStats: () => api.get('/rooms/stats'),
};

// ===========================
// Routines API
// ===========================
export const routinesAPI = {
  getAll: () => api.get('/routines'), // FIX: Changed from /selfstudy to match server.js
  getById: (id) => api.get(`/routines/${id}`),
  create: (data) => api.post('/routines', data), // FIX: Changed from /create
  update: (id, data) => api.put(`/routines/${id}`, data),
  delete: (id) => api.delete(`/routines/${id}`),
  uploadPDFs: (formData) =>
    api.post('/routines/upload-pdfs', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};

// ===========================
// Sessions API
// ===========================
export const sessionsAPI = {
  // FIX #2: Changed to POST /sessions, which matches the backend route
  start: (data) => api.post('/sessions', data),

  // FIX #1: Added the missing getActiveSession function
  getActiveSession: () => api.get('/sessions/active/current'),
  
  // FIX: Changed to PATCH request and corrected URL
  end: (sessionId) => api.patch(`/sessions/${sessionId}/end`),

  getById: (sessionId) => api.get(`/sessions/${sessionId}`),
  getRecent: () => api.get('/sessions/recent'),
};

// ===========================
// Interactions API
// ===========================
export const interactionsAPI = {
  saveInteraction: (sessionId, type, data) =>
    api.post(`/interactions/${sessionId}`, { type, data }),

  saveBatch: (sessionId, interactions) =>
    api.post(`/interactions/${sessionId}/batch`, { interactions }),

  getBySession: (sessionId) => api.get(`/interactions/${sessionId}`),

  getOverallAnalytics: () => api.get('/interactions/analytics/overall'),

  getAnalytics: (sessionId) =>
    api.get(`/interactions/${sessionId}/analytics`),

  getHighlights: (sessionId) =>
    api.get(`/interactions/${sessionId}/highlights`),

  shareReport: (data) => api.post('/interactions/share-report', data),
};

// ===========================
// AI API
// ===========================
export const aiAPI = {
  generateInsights: (sessionId) =>
    api.post('/ai/generate-insights', { sessionId }),
  getSummary: (data) => api.post('/ai/summary', data),
};

// ===========================
// Default export
// ===========================
export default api;